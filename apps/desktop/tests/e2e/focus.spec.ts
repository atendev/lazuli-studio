import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

const view = {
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

async function mockCore(page: Page) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript(
    ([project, text]) => {
      const w = window as unknown as {
        __lazuliMockIPC: (
          cb: (cmd: string, args: Record<string, unknown>) => unknown,
          options?: { shouldMockEvents: boolean },
        ) => void;
        __calls: { cmd: string; args: Record<string, unknown> }[];
      };
      w.__calls = [];
      const fixed: Record<string, unknown> = {
        window_project: project,
        launch_report: [],
        recent_projects: [],
        prefs_get: { theme: "system", zoom: null },
        restore_state_set: null,
        document_close: null,
        focus_mode_set: null,
      };
      w.__lazuliMockIPC(
        (cmd, args) => {
          if (cmd === "focus_mode_set") w.__calls.push({ cmd, args });
          if (cmd === "document_open") return { text, hash: "h0" };
          if (cmd === "document_save") return { result: "Saved", hash: "h1" };
          return fixed[cmd];
        },
        { shouldMockEvents: true },
      );
    },
    [view, TEXT] as const,
  );
}

const emit = (page: Page, event: string, payload: unknown) =>
  page.evaluate(
    ([name, data]) =>
      (
        window as unknown as { __lazuliEmit: (e: string, p: unknown) => Promise<void> }
      ).__lazuliEmit(name as string, data),
    [event, payload],
  );

const shot = (page: Page, name: string) =>
  process.env.LAZULI_SHOTS
    ? page.screenshot({ path: resolve(process.env.LAZULI_SHOTS, name) })
    : Promise.resolve(undefined);

for (const scheme of ["light", "dark"] as const) {
  test(`focus mode matches the approved design in ${scheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: scheme });
    await mockCore(page);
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
    const calls = await page.evaluate(() =>
      (window as unknown as { __calls: { args: { on: boolean } }[] }).__calls.map((c) => c.args.on),
    );
    expect(calls).toEqual([true, false]);
  });
}
