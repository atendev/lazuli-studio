// Page-side helpers for wordcount.spec.ts. They run inside the app's webview through
// `browser.execute`, so each one is self-contained. The Playwright check against the mocked UI
// imports this same file, so the selectors are proved before the suite runs in CI.

/** The word count the status bar shows ("9 words"), or "" when it shows none. */
export const statusWords = (): string =>
  document.querySelector("footer.status > span:first-child")?.textContent ?? "";

/**
 * Inserts text at the editor's cursor as one input event, the same path typeIntoEditor uses. The
 * caller moves the cursor first, so the text lands after what is already typed.
 */
export const insertAtCursor = (value: string): boolean => {
  document.querySelector<HTMLElement>('[aria-label="Document text"]')?.focus();
  return document.execCommand("insertText", false, value);
};

/** The title of the Document the breadcrumb names, the last part of its path. */
export const openTitle = (): string => {
  const parts = document.querySelectorAll("nav[aria-label='Path'] .crumb-part");
  return parts.length > 0 ? (parts[parts.length - 1]?.textContent ?? "") : "";
};
