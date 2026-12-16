// Page-side helpers for focus.spec.ts. They run inside the app's webview through `browser.execute`,
// so each one is self-contained. tests/e2e/focusPage.spec.ts runs these same functions against the
// mocked UI in Chromium, so the selectors are proved before the suite runs in CI.

/** What a writer sees of the window's parts. */
export type FocusLayout = {
  /** The window's data-focus attribute: "on" in focus mode, null otherwise. */
  focus: string | null;
  binder: boolean;
  breadcrumb: boolean;
  /** The normal status bar (word count on the left, save state on the right). */
  statusBar: boolean;
  /** The faint footer focus mode shows instead. */
  focusFooter: boolean;
  hint: string;
  /** The hint's computed opacity: 1 while it shows, 0 once it has faded. */
  hintOpacity: number;
  /** The word count in whichever footer shows. */
  words: string;
  /** The editor is on screen and has a size. */
  editorShown: boolean;
  dialogs: number;
};

/** The parts of the window that show, read from the DOM. */
export const focusLayout = (): FocusLayout => {
  const present = (selector: string) => document.querySelector(selector) !== null;
  const editor = document.querySelector('[aria-label="Document text"]');
  const box = editor?.getBoundingClientRect();
  const hint = document.querySelector(".focus-hint");
  const count = document.querySelector(
    "footer.focus-footer > span:last-child, footer.status > span:first-child",
  );
  return {
    focus: document.querySelector(".window")?.getAttribute("data-focus") ?? null,
    binder: present("aside.binder"),
    breadcrumb: present('nav[aria-label="Path"]'),
    statusBar: present("footer.status"),
    focusFooter: present("footer.focus-footer"),
    hint: hint?.textContent?.trim() ?? "",
    hintOpacity: hint ? Number(getComputedStyle(hint).opacity) : -1,
    words: count?.textContent ?? "",
    editorShown: (box?.width ?? 0) > 0 && (box?.height ?? 0) > 0,
    dialogs: document.querySelectorAll('[role="dialog"]').length,
  };
};

/** The word count the focus footer shows ("9 words"), or "" when it shows none. */
export const focusWords = (): string =>
  document.querySelector("footer.focus-footer > span:last-child")?.textContent ?? "";

/** The colours of the focus footer as the browser computes them. */
export type FooterLook = { page: string; footer: string; hint: string; words: string };

export const footerLook = (): FooterLook => {
  const colour = (selector: string, property: "color" | "backgroundColor") => {
    const element = document.querySelector(selector);
    return element ? getComputedStyle(element)[property] : "";
  };
  return {
    page: getComputedStyle(document.querySelector(".frame") ?? document.body).backgroundColor,
    footer: colour("footer.focus-footer", "backgroundColor"),
    hint: colour(".focus-hint", "color"),
    words: colour("footer.focus-footer > span:last-child", "color"),
  };
};

/** Whether the editor holds the keyboard focus. */
export const editorFocused = (): boolean =>
  document.activeElement?.matches('[aria-label="Document text"]') ?? false;

/** Where the caret is, as a character count from the start of the editor's text; -1 with none. */
export const caretOffset = (): number => {
  const editor = document.querySelector('[aria-label="Document text"]');
  const selection = window.getSelection();
  if (!editor || !selection || selection.rangeCount === 0 || !selection.anchorNode) return -1;
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.setEnd(selection.anchorNode, selection.anchorOffset);
  return range.toString().length;
};

/** The label of the window this page is in; the window plugin's commands take it. */
export const windowLabel = (): string =>
  (
    window as unknown as {
      __TAURI_INTERNALS__?: { metadata?: { currentWindow?: { label?: string } } };
    }
  ).__TAURI_INTERNALS__?.metadata?.currentWindow?.label ?? "main";
