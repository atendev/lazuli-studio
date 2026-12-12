import assert from "node:assert/strict";
import { join } from "node:path";
import { browser } from "@wdio/globals";
import { chapter, OPENING_LINE } from "./chapter";
import { type OpenTiming, type ScrollRun, scrollThrough, timeOpen } from "./previewPage";
import {
  buildProject,
  editorText,
  openProjectByPath,
  projectsDir,
  read,
  row,
  until,
} from "./support";

const name = "Preview Check";
const root = () => join(projectsDir(), name);
const longFile = () => join(root(), "Manuscript", "Long Chapter.md");

// The 100 ms open target and the 16.7 ms frame target are for a laptop. The bounds are ticket 018's:
// the open target times five, because CI is a shared runner, and a scroll step of 100 ms, times two
// because the built app is WebKit on a software renderer (Xvfb has no GPU). CI measured a worst step
// of 106 to 134 ms. The measured numbers are printed, so a slow run shows how far off it was.
const OPEN_BUDGET_MS = 500;
const SCROLL_STEP_BUDGET_MS = 200;
// Two frames at 60 Hz plus slack. Software rendering still paints each step in about one frame.
const MEDIAN_FRAME_BUDGET_MS = 50;

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

const text = chapter(10_000);

describe("the live preview on a 10k-word chapter in the built app", () => {
  before(async () => {
    const words = text.split(/\s+/).length;
    assert.ok(words > 9_900 && words < 13_000, `the chapter has ${words} words`);
    buildProject(root(), {
      "Manuscript/Long Chapter.md": text,
      "Manuscript/Short.md": "A short note before the long one",
    });
    await openProjectByPath(root(), name);
    await row("Long Chapter").waitForExist({ timeout: 10_000 });
    // A first open warms the editor and the parser, so the timed open measures a Document switch
    // and not the first one of the session.
    await row("Short").click();
    await until("Short in the editor", async () => (await editorText()).includes("short note"));
  });

  it("opens the chapter inside the render budget with the live preview drawn", async () => {
    const timing = (await browser.executeAsync(
      timeOpen,
      "Long Chapter",
      OPENING_LINE,
    )) as OpenTiming;
    console.log(`preview: opened the 10k-word chapter in ${timing.ms.toFixed(0)} ms`);
    assert.ok(timing.ok, "the editor never showed the chapter's opening line");
    assert.ok(
      timing.ms < OPEN_BUDGET_MS,
      `the open took ${timing.ms.toFixed(0)} ms, over ${OPEN_BUDGET_MS} ms`,
    );
    const strong = await browser.execute(
      () => document.querySelectorAll('[aria-label="Document text"] .lp-strong').length,
    );
    assert.ok(strong > 0, "the live preview drew its marks");
    assert.equal(read(longFile()), text, "opening left the file as it was");
  });

  it("scrolls the whole chapter without a slow frame", async () => {
    await until("the editor to show the chapter", async () =>
      (await editorText()).includes(OPENING_LINE),
    );
    const run = (await browser.executeAsync(scrollThrough, 40)) as ScrollRun;
    const worst = Math.max(...run.steps);
    const mid = median(run.steps);
    console.log(
      `preview: ${run.steps.length} scroll steps, median ${mid.toFixed(1)} ms, worst ${worst.toFixed(1)} ms`,
    );
    assert.ok(run.ok, "the editor's scroller was not found");
    assert.equal(run.steps.length, 40);
    assert.ok(run.range > 2_000, `the chapter scrolls a long way (range ${run.range})`);
    assert.ok(run.top > run.range * 0.9, `the run reached the end (top ${run.top})`);
    assert.ok(run.strong > 0, "the live preview marks are drawn at the end");
    assert.ok(worst < SCROLL_STEP_BUDGET_MS, `the slowest step took ${worst.toFixed(1)} ms`);
    assert.ok(mid < MEDIAN_FRAME_BUDGET_MS, `the median step took ${mid.toFixed(1)} ms`);
    assert.equal(read(longFile()), text, "scrolling left the file as it was");
  });
});
