import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import {
  caretOffset,
  editorFocused,
  type FocusLayout,
  type FooterLook,
  focusLayout,
  focusWords,
  footerLook,
  windowLabel,
} from "../smoke/focusPage";
import { invokeCommand, parseOutcome } from "../smoke/startwindowPage";
import { calls, emit, mockTauri } from "./mock";

const designView = {
  path: "/tmp/lazuli-e2e/My Novel",
  name: "My Novel",
  format: 1,
  labels: [],
  statuses: [],
  tree: {
    manuscript: [{ id: "doc1", name: "Chapter 3.md", children: null }],
    research: [],
    trash: [],
    missing: [],
  },
  restore: null,
};

const MOCK = resolve(process.cwd(), "../../.plan/maps/alpha-build/assets/025-screens-mock.html");

const TEXT =
  "The trick, it turned out, was wax and lye and patience. You knead the powder into a dough and leave it for days, and the blue lets go of everything that isn't blue.\n\nOn the fourth morning he pressed the dough under warm water and watched the first colour bleed out into the basin.\n\nHe set the dish on the sill to dry and sat down on the floor beside it";

const mockDesignCore = (page: Page) =>
  mockTauri(page, {
    window_project: designView,
    restore_state_set: null,
    document_open: { text: TEXT, hash: "h0" },
    document_save: { result: "Saved", hash: "h1" },
    document_close: null,
    focus_mode_set: null,
  });

const shot = (page: Page, name: string) =>
  process.env.LAZULI_SHOTS
    ? page.screenshot({ path: resolve(process.env.LAZULI_SHOTS, name) })
    : Promise.resolve(undefined);

for (const scheme of ["light", "dark"] as const) {
  test(`focus mode matches the approved design in ${scheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: scheme });
    await mockDesignCore(page);
    await page.goto("/");
    await page.getByRole("treeitem", { name: "Chapter 3", exact: true }).click();
    const box = page.getByRole("textbox", { name: "Document text" });
    await expect(box).toContainText("The trick, it turned out");
    await emit(page, "menu-chosen", { action: "focus_mode" });

    const hint = page.getByText("Esc to leave focus mode");
    await expect(hint).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Binder" })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Path" })).toHaveCount(0);
    await shot(page, `025-focus-${scheme}-entry.png`);

    const footer = page.locator(".focus-footer");
    const style = await footer.evaluate((el) => {
      const css = getComputedStyle(el);
      const root = getComputedStyle(document.documentElement);
      return {
        height: el.getBoundingClientRect().height,
        bottom: Math.round(window.innerHeight - el.getBoundingClientRect().bottom),
        color: css.color,
        background: css.backgroundColor,
        size: css.fontSize,
        padLeft: css.paddingLeft,
        padRight: css.paddingRight,
        numeric: css.fontVariantNumeric,
        justify: css.justifyContent,
        tertiary: root.getPropertyValue("--lz-text-tertiary").trim(),
        page: getComputedStyle(document.querySelector(".frame") ?? document.body).backgroundColor,
      };
    });
    expect(style.height).toBe(32);
    expect(style.bottom).toBe(0);
    expect(style.size).toBe("12px");
    expect(style.background).toBe(style.page);
    const tertiary = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--lz-text-tertiary)";
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    expect(style.color).toBe(tertiary);

    const mock = await page.context().newPage();
    await mock.emulateMedia({ colorScheme: scheme });
    await mock.goto(pathToFileURL(MOCK).href);
    const approved = await mock
      .locator(`.win.${scheme === "light" ? "l" : "d"} .ft`)
      .first()
      .evaluate((el) => {
        const css = getComputedStyle(el);
        const win = getComputedStyle(el.parentElement as HTMLElement);
        return {
          height: el.getBoundingClientRect().height,
          color: css.color,
          background: win.backgroundColor,
          size: css.fontSize,
          padLeft: css.paddingLeft,
          padRight: css.paddingRight,
          numeric: css.fontVariantNumeric,
          justify: css.justifyContent,
        };
      });
    await mock.close();
    expect({
      height: style.height,
      color: style.color,
      background: style.background,
      size: style.size,
      padLeft: style.padLeft,
      padRight: style.padRight,
      numeric: style.numeric,
      justify: style.justify,
    }).toEqual(approved);

    await expect(footer.locator("span").last()).toHaveText(/^\d+ words$/);
    const left = await hint.boundingBox();
    const right = await footer.locator("span").last().boundingBox();
    expect(left?.x).toBeLessThan(40);
    expect((right?.x ?? 0) + (right?.width ?? 0)).toBeGreaterThan(1280 - 40);

    await expect(hint).toHaveCSS("opacity", "0", { timeout: 6000 });
    await shot(page, `025-focus-${scheme}-faded.png`);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
    const set = await calls(page, "focus_mode_set");
    expect(set.map((c) => c.args.on)).toEqual([true, false]);
  });
}

const helperView = {
  path: "/tmp/lazuli-e2e/Focus Check",
  name: "Focus Check",
  format: 1,
  labels: [],
  statuses: [],
  tree: {
    manuscript: [{ id: "doc1", name: "Writing.md", children: null }],
    research: [],
    trash: [],
    missing: [],
  },
  restore: null,
};

const HELPER_TEXT = "The quiet lake held the café lights until morning";

async function mockHelperCore(page: Page) {
  await mockTauri(page, {
    window_project: helperView,
    restore_state_set: null,
    document_open: { text: HELPER_TEXT, hash: "h0" },
    document_save: { result: "Saved", hash: "h1" },
    document_close: null,
  });
  // Stands in for the shell's window state: focus_mode_set writes it, is_fullscreen reads it.
  await page.addInitScript(() => {
    let fullscreen = false;
    window.__handlers = {
      ...window.__handlers,
      focus_mode_set: (args) => {
        fullscreen = args.on === true;
        return null;
      },
      "plugin:window|is_fullscreen": () => fullscreen,
    };
  });
}

test("the smoke spec's helpers read the layout, the footer, the caret and the window state", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockHelperCore(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Writing", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("The quiet lake");
  await expect.poll(() => page.evaluate(editorFocused)).toBe(true);

  expect(await page.evaluate(windowLabel)).toBe("main");
  const normal: FocusLayout = await page.evaluate(focusLayout);
  expect(normal).toMatchObject({
    focus: null,
    binder: true,
    breadcrumb: true,
    statusBar: true,
    focusFooter: false,
    editorShown: true,
    dialogs: 0,
    words: "9 words",
  });

  await box.click();
  await page.keyboard.press("Control+End");
  const caret = await page.evaluate(caretOffset);
  expect(caret).toBe(HELPER_TEXT.length);

  await emit(page, "menu-chosen", { action: "focus_mode" });
  await expect.poll(async () => (await page.evaluate(focusLayout)).focusFooter).toBe(true);
  const focused: FocusLayout = await page.evaluate(focusLayout);
  expect(focused).toMatchObject({
    focus: "on",
    binder: false,
    breadcrumb: false,
    statusBar: false,
    focusFooter: true,
    hint: "Esc to leave focus mode",
    editorShown: true,
    dialogs: 0,
    words: "9 words",
  });
  expect(await page.evaluate(focusWords)).toBe("9 words");
  expect(await page.evaluate(caretOffset)).toBe(caret);
  const look: FooterLook = await page.evaluate(footerLook);
  expect(look.footer).toBe(look.page);
  expect(look.hint).not.toBe(look.page);
  expect(look.words).toBe(look.hint);

  await expect
    .poll(() => page.evaluate(focusLayout).then((l) => l.hintOpacity), {
      timeout: 6000,
    })
    .toBe(0);

  await page.keyboard.press("Escape");
  await expect.poll(async () => (await page.evaluate(focusLayout)).binder).toBe(true);
  expect(await page.evaluate(focusLayout)).toMatchObject({
    focus: null,
    breadcrumb: true,
    statusBar: true,
    focusFooter: false,
  });
  expect(await page.evaluate(caretOffset)).toBe(caret);
});

test("the smoke spec's command call reads the window's full screen state", async ({ page }) => {
  await mockHelperCore(page);
  await page.goto("/");
  const call = (cmd: string, args: Record<string, unknown>) =>
    page.evaluate(
      ([source, name, data]) =>
        new Promise<string>((done) => {
          const run = new Function(`return (${source})`)() as (
            c: string,
            a: Record<string, unknown>,
            d: (o: string) => void,
          ) => void;
          run(name as string, data as Record<string, unknown>, done);
        }),
      [invokeCommand.toString(), cmd, args] as const,
    );
  const read = async (cmd: string, args: Record<string, unknown>) =>
    parseOutcome(await call(cmd, args));
  expect((await read("plugin:window|is_fullscreen", { label: "main" })).value).toBe(false);
  expect((await read("focus_mode_set", { on: true })).ok).toBe(true);
  expect((await read("plugin:window|is_fullscreen", { label: "main" })).value).toBe(true);
  expect((await read("focus_mode_set", { on: false })).ok).toBe(true);
  expect((await read("plugin:window|is_fullscreen", { label: "main" })).value).toBe(false);
});
