// Page-side helpers for savefailed.spec.ts. They run inside the app's webview through
// `browser.execute`, so each one is self-contained. tests/e2e/savefailedPage.spec.ts runs these same
// functions against the mocked UI in Chromium, so the selectors and the stub are proved before the
// suite runs in CI.

/** What the open dialog says: its title, its body text and the labels of its buttons. */
export type DialogView = { title: string; text: string; buttons: string[]; alerts: string[] };

/** The open dialog, or null when none shows. */
export const dialogView = (): DialogView | null => {
  const dialog = document.querySelector('[role="dialog"]');
  if (!dialog) return null;
  const text = (node: Element | null) => (node?.textContent ?? "").replace(/\s+/g, " ").trim();
  return {
    title: text(dialog.querySelector("h3")),
    text: text(dialog.querySelector(".body")),
    buttons: [...dialog.querySelectorAll("button")].map((button) => text(button)),
    alerts: [...dialog.querySelectorAll('[role="alert"]')].map((alert) => text(alert)),
  };
};

/** The save state the status bar shows ("Saved", "Edited", "Not saved"…). */
export const saveStatus = (): string =>
  (document.querySelector('[role="status"]')?.textContent ?? "").trim();

/**
 * Inserts text at the editor's cursor as one input event, the same path typeIntoEditor uses. The
 * caller moves the cursor to the end first, so the text lands after what is already typed.
 */
export const insertAtCursor = (value: string): boolean => {
  document.querySelector<HTMLElement>('[aria-label="Document text"]')?.focus();
  return document.execCommand("insertText", false, value);
};

/** A call the stubbed native Save a copy dialog received. */
export type DialogCall = { cmd: string; args: unknown };

type FetchLike = typeof window.fetch;

/**
 * Stands in for the native Save a copy dialog and for nothing else. A native dialog cannot be
 * answered over WebDriver, so the stub answers `plugin:dialog|save` with `path`; every other request
 * goes on to the real IPC, so `save_copy` still runs in the Rust shell and writes the file.
 *
 * Tauri defines `window.__TAURI_INTERNALS__` and its `invoke` and `ipc` with `Object.defineProperty`
 * and no flags, so none of them can be assigned, redefined or wrapped, and the app's own bundle holds
 * the only other path to them. The one writable seam left is the global `fetch`: on Linux the real
 * `ipc` posts each command to `ipc://localhost/<encoded command>` through a bare `fetch` call that
 * is looked up at call time, then reads the answer from the response's `Tauri-Response` header and
 * body. The stub wraps `window.fetch`, answers the save-dialog request with a JSON response that
 * says "ok" and holds `path`, and passes everything else to the original. Returns "" when
 * installed, or a message that says what went wrong.
 */
export const stubSaveDialog = (path: string): string => {
  const w = window as unknown as { fetch: FetchLike; __saveDialogCalls?: DialogCall[] };
  const realFetch = w.fetch;
  const calls: DialogCall[] = [];
  w.__saveDialogCalls = calls;
  const stub: FetchLike = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    let cmd = "";
    try {
      cmd = decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
    } catch {
      // not an absolute URL, so not an IPC call
    }
    if (cmd !== "plugin:dialog|save") return realFetch.call(w, input, init);
    let args: unknown = init?.body ?? null;
    if (typeof args === "string") {
      try {
        args = JSON.parse(args);
      } catch {
        // keep the raw body
      }
    }
    calls.push({ cmd, args });
    return Promise.resolve(
      new Response(JSON.stringify(path), {
        status: 200,
        headers: { "Content-Type": "application/json", "Tauri-Response": "ok" },
      }),
    );
  };
  try {
    w.fetch = stub;
  } catch (error) {
    return `window.fetch cannot be replaced: ${String(error)}`;
  }
  if (w.fetch !== stub) return "window.fetch was not replaced by the stub";
  return "";
};

/** The calls the stubbed Save a copy dialog got, in order. */
export const saveDialogCalls = (): DialogCall[] =>
  (window as unknown as { __saveDialogCalls?: DialogCall[] }).__saveDialogCalls ?? [];
