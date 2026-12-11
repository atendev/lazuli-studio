// Page-side helpers for forms.spec.ts. They run inside the app's webview through `browser.execute`, so
// each one is self-contained. The Playwright check against the mocked UI imports this same file, so
// the selectors are proved before the suite runs in CI.

export type LinkMark = { text: string; missing: boolean };

/** Every Document link the editor draws, with whether the live preview marked it as missing. */
export const linkMarks = (): LinkMark[] =>
  [...document.querySelectorAll('[aria-label="Document text"] .lp-wiki')].map((mark) => ({
    text: (mark.textContent ?? "").trim(),
    missing: mark.classList.contains("lp-missing"),
  }));

/** The status bar's message: a missing link's note, or the save state when there is no note. */
export const statusMessage = (): string =>
  document.querySelector('footer.status [role="status"]')?.textContent ?? "";

export type ImageState = { src: string; alt: string; loaded: boolean; broken: boolean };

/**
 * The images the editor draws under their lines, one entry per image block. `loaded` is true only when
 * the webview fetched and decoded the file: `complete` alone is also true for an image that failed,
 * and a block that exists proves nothing about the asset protocol. A failed load makes the editor drop
 * the img element and keep the alt text in a block marked broken, so a block with no img is broken.
 */
export const imageStates = (): ImageState[] =>
  [...document.querySelectorAll<HTMLElement>('[aria-label="Document text"] .lp-image')].map(
    (block) => {
      const img = block.querySelector("img");
      return {
        src: img?.src ?? "",
        alt: img?.alt ?? block.textContent ?? "",
        loaded: Boolean(img?.complete && (img?.naturalWidth ?? 0) > 0),
        broken: block.classList.contains("lp-image-broken"),
      };
    },
  );
