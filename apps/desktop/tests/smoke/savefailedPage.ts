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

type Internals = {
  invoke: (cmd: string, args?: unknown, options?: unknown) => Promise<unknown>;
};

/**
 * Stands in for the native Save a copy dialog and for nothing else. A native dialog cannot be
 * answered over WebDriver, so the stub answers `plugin:dialog|save` with `path`; every other command
 * goes on to the real IPC, so `save_copy` still runs in the Rust shell and writes the file.
 *
 * Tauri defines `__TAURI_INTERNALS__.invoke` as a read-only property, so it cannot be assigned. The
 * app reads `window.__TAURI_INTERNALS__.invoke` at call time, so the whole object is replaced by a
 * proxy over an empty target (a proxy over the real object would have to return the read-only
 * property unchanged). Every other property is forwarded to the real object. Returns "" when
 * installed, or a message that says what went wrong.
 */
export const stubSaveDialog = (path: string): string => {
  const w = window as unknown as {
    __TAURI_INTERNALS__?: Internals;
    __saveDialogCalls?: DialogCall[];
  };
  const real = w.__TAURI_INTERNALS__;
  if (!real) return "window.__TAURI_INTERNALS__ is missing";
  const calls: DialogCall[] = [];
  w.__saveDialogCalls = calls;
  const stub = (cmd: string, args?: unknown, options?: unknown): Promise<unknown> => {
    if (cmd === "plugin:dialog|save") {
      calls.push({ cmd, args });
      return Promise.resolve(path);
    }
    return real.invoke(cmd, args, options);
  };
  const proxy = new Proxy(
    {},
    {
      get: (_target, key) => {
        if (key === "invoke") return stub;
        const value = Reflect.get(real, key);
        return typeof value === "function" ? value.bind(real) : value;
      },
      has: (_target, key) => Reflect.has(real, key),
    },
  );
  try {
    w.__TAURI_INTERNALS__ = proxy as unknown as Internals;
  } catch (error) {
    return `window.__TAURI_INTERNALS__ cannot be replaced: ${String(error)}`;
  }
  if (w.__TAURI_INTERNALS__?.invoke !== stub) {
    return "window.__TAURI_INTERNALS__ was not replaced by the stub";
  }
  return "";
};

/** The calls the stubbed Save a copy dialog got, in order. */
export const saveDialogCalls = (): DialogCall[] =>
  (window as unknown as { __saveDialogCalls?: DialogCall[] }).__saveDialogCalls ?? [];
