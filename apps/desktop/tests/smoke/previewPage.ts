// Page-side helpers for preview.spec.ts and restore.spec.ts. They run inside the app's webview
// through `browser.execute`, so each one is self-contained. The Playwright check against the mocked
// UI imports this same file, so the selectors are proved before the suite runs in CI.

export type OpenTiming = { ok: boolean; ms: number };

/**
 * Clicks a Binder row and reports how long the editor takes to show the Document. The clock starts
 * at the click and stops two frames after the editor's text holds `marker`, a string only the
 * Document's first lines contain. It covers the `document_open` call and the render, so it is an
 * upper bound on the render work alone. Use with `browser.executeAsync`; `done` is the last argument.
 */
export const timeOpen = (
  title: string,
  marker: string,
  done: (timing: OpenTiming) => void,
): void => {
  const rows = [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const target = rows.find(
    (item) => (item.querySelector(".bt")?.textContent ?? "").trim() === title,
  );
  const started = performance.now();
  if (!target) {
    done({ ok: false, ms: -1 });
    return;
  }
  const giveUp = started + 20_000;
  const poll = () => {
    const text = document.querySelector('[aria-label="Document text"]')?.textContent ?? "";
    if (text.includes(marker)) {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => done({ ok: true, ms: performance.now() - started })),
      );
    } else if (performance.now() > giveUp) {
      done({ ok: false, ms: performance.now() - started });
    } else {
      requestAnimationFrame(poll);
    }
  };
  target.click();
  poll();
};

export type ScrollRun = {
  /** Whether the editor's scroller was found. */
  ok: boolean;
  /** Per step: time from setting scrollTop to the next painted frame, in ms. */
  steps: number[];
  /** Where the scroller ended. */
  top: number;
  /** How far the scroller can go. */
  range: number;
  /** The live preview's marks in view at the end (strong text), proof the lines were drawn. */
  strong: number;
};

/**
 * Scrolls the editor from top to bottom in `count` equal steps, one per frame, and times each step
 * from the scrollTop write to the frame after it. A step that does heavy work shows as a long frame.
 * Use with `browser.executeAsync`; `done` is the last argument.
 */
export const scrollThrough = (count: number, done: (run: ScrollRun) => void): void => {
  const scroller = document.querySelector<HTMLElement>(".cm-scroller");
  if (!scroller) {
    done({ ok: false, steps: [], top: 0, range: 0, strong: 0 });
    return;
  }
  const range = scroller.scrollHeight - scroller.clientHeight;
  const steps: number[] = [];
  let index = 0;
  const next = () => {
    if (index >= count) {
      done({
        ok: true,
        steps,
        top: scroller.scrollTop,
        range,
        strong: scroller.querySelectorAll(".lp-strong").length,
      });
      return;
    }
    index++;
    const started = performance.now();
    scroller.scrollTop = (range * index) / count;
    // Reading layout inside the step makes it pay for the layout work now, not in the next frame.
    void scroller.offsetHeight;
    requestAnimationFrame(() => {
      steps.push(performance.now() - started);
      next();
    });
  };
  next();
};

/** The editor's scroll position in px, or -1 when there is no editor. */
export const scrollTop = (): number =>
  document.querySelector<HTMLElement>(".cm-scroller")?.scrollTop ?? -1;

/**
 * The editor's scroll position once it has held still for `frames` painted frames, or where it is
 * after 5 s. A page-down moves the scroll in CodeMirror's next measure, and a long Document lays out
 * from estimated line heights, so the offset keeps shifting after the key returns, most on WebKit.
 * Use with `browser.executeAsync`; `done` is the last argument.
 */
export const settledScrollTop = (frames: number, done: (top: number) => void): void => {
  const scroller = document.querySelector<HTMLElement>(".cm-scroller");
  if (!scroller) {
    done(-1);
    return;
  }
  const giveUp = performance.now() + 5_000;
  let last = scroller.scrollTop;
  let still = 0;
  const tick = () => {
    const now = scroller.scrollTop;
    still = now === last ? still + 1 : 0;
    last = now;
    if (still >= frames || performance.now() > giveUp) done(now);
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

/** Scrolls the editor to `top` px and returns where it landed after the clamp. */
export const scrollTo = (top: number): number => {
  const scroller = document.querySelector<HTMLElement>(".cm-scroller");
  if (!scroller) return -1;
  scroller.scrollTop = top;
  return scroller.scrollTop;
};

/** The window's content size, which is what the shell saves and restores. */
export const innerSize = (): { width: number; height: number } => ({
  width: window.innerWidth,
  height: window.innerHeight,
});
