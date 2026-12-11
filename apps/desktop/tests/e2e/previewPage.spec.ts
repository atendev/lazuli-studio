import { expect, type Page, test } from "@playwright/test";
import { chapter, OPENING_LINE } from "../smoke/chapter";
import {
  innerSize,
  type OpenTiming,
  type ScrollRun,
  scrollThrough,
  scrollTo,
  scrollTop,
  settledScrollTop,
  timeOpen,
} from "../smoke/previewPage";
import { MOCK_BUNDLE } from "./global-setup";

// Proves the page-side helpers and selectors of the built-app specs (smoke/preview.spec.ts and
// smoke/restore.spec.ts) against the mocked UI, because the smoke suite itself only runs on CI's
// Linux job.

const long = chapter(10_000);

const view = {
  path: "/tmp/lazuli e2e/Preview Check",
  name: "Preview Check",
  format: 1,
  labels: [],
  statuses: [],
  tree: {
    manuscript: [
      { id: "long", name: "Long Chapter.md", children: null },
      { id: "short", name: "Short.md", children: null },
    ],
    research: [],
    trash: [],
    missing: [],
  },
  restore: { expanded: [] },
};

const TEXTS: Record<string, string> = { long, short: "A short note before the long one" };

async function mockProject(page: Page) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript(
    ([project, texts]: [Record<string, unknown>, Record<string, string>]) => {
      const w = window as unknown as {
        __lazuliMockIPC: (cb: (cmd: string, args: Record<string, unknown>) => unknown) => void;
      };
      const fixed: Record<string, unknown> = {
        window_project: project,
        launch_report: [],
        recent_projects: [],
        prefs_get: { theme: "system", zoom: null },
        restore_state_set: null,
      };
      w.__lazuliMockIPC((cmd, args) => {
        if (cmd === "document_open") return { text: texts[String(args.id)] ?? "", hash: "h0" };
        if (cmd === "document_save") return { result: "Saved", hash: "h1" };
        if (cmd === "document_close") return null;
        if (cmd === "restore_state_set") {
          const sink = window as unknown as { __restoreSets?: unknown[] };
          sink.__restoreSets = [...(sink.__restoreSets ?? []), args.patch];
        }
        return fixed[cmd];
      });
    },
    [view, TEXTS] as [Record<string, unknown>, Record<string, string>],
  );
}

/** Runs a helper written for `browser.executeAsync`: the function, its arguments, then `done`. */
// biome-ignore lint/complexity/noBannedTypes: the helpers have different signatures
function runAsync<T>(page: Page, helper: Function, ...args: unknown[]): Promise<T> {
  return page.evaluate(
    ([source, values]) =>
      new Promise<T>((resolve) => {
        const run = new Function(`return (${source})`)() as (...all: unknown[]) => void;
        run(...(values as unknown[]), resolve);
      }),
    [helper.toString(), args] as [string, unknown[]],
  );
}

test("the smoke spec's helpers time an open, scroll the chapter and read the window", async ({
  page,
}) => {
  await mockProject(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Short", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Document text" })).toContainText("short note");

  const opened = await runAsync<OpenTiming>(page, timeOpen, "Long Chapter", OPENING_LINE);
  expect(opened.ok).toBe(true);
  expect(opened.ms).toBeGreaterThan(0);
  expect(opened.ms).toBeLessThan(5_000);
  await expect(page.getByRole("treeitem", { name: "Long Chapter" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.locator('[aria-label="Document text"] .lp-strong').first()).toBeAttached();

  const run = await runAsync<ScrollRun>(page, scrollThrough, 40);
  expect(run.ok).toBe(true);
  expect(run.steps).toHaveLength(40);
  expect(run.steps.every((step) => step > 0)).toBe(true);
  expect(run.range).toBeGreaterThan(2_000);
  expect(run.top).toBeGreaterThan(run.range * 0.9);
  expect(run.strong).toBeGreaterThan(0);

  const top = await page.evaluate(scrollTop);
  expect(top).toBeGreaterThan(0);
  expect(await page.evaluate(scrollTo, 120)).toBe(120);
  expect(await page.evaluate(scrollTop)).toBe(120);
  const size = await page.evaluate(innerSize);
  expect(size.width).toBeGreaterThan(0);
  expect(size.height).toBeGreaterThan(0);
});

test("a title with no row is reported as not opened", async ({ page }) => {
  await mockProject(page);
  await page.goto("/");
  await expect(page.getByRole("treeitem", { name: "Short", exact: true })).toBeVisible();
  const opened = await runAsync<OpenTiming>(page, timeOpen, "No Such Row", OPENING_LINE);
  expect(opened).toEqual({ ok: false, ms: -1 });
});

test("the restore spec's keys move the cursor and the scroll, and both reach restore_state_set", async ({
  page,
}) => {
  await mockProject(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Long Chapter", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText(OPENING_LINE);

  // The same moves restore.spec.ts makes: click in the editor, Ctrl+Home, three page-downs, then a
  // scroll that leaves the cursor behind.
  await box.click();
  await page.keyboard.press("Control+Home");
  for (let n = 0; n < 3; n++) await page.keyboard.press("PageDown");
  // The page-downs scroll in CodeMirror's next measure, and a long Document keeps adjusting its
  // line heights, so each read waits for the scroll to hold still.
  const before = await runAsync<number>(page, settledScrollTop, 3);
  expect(before).toBeGreaterThan(0);
  await page.evaluate(scrollTo, before + 300);
  const after = await runAsync<number>(page, settledScrollTop, 3);
  expect(after).toBeGreaterThan(before);

  // The saver waits 2 s for more changes, then sends the whole patch, which holds the scroll the
  // editor settled on.
  await expect
    .poll(
      async () => {
        const sets = await page.evaluate(
          () =>
            (window as unknown as { __restoreSets?: { cursor?: number; scroll?: number }[] })
              .__restoreSets ?? [],
        );
        const last = sets.at(-1);
        return (last?.cursor ?? 0) > 0 && last?.scroll === after;
      },
      { timeout: 8_000 },
    )
    .toBe(true);
});
