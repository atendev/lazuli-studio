import { expect, type Page, test } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

type Row = { kind: "item"; item: Record<string, unknown> } | { kind: "separator" };
const item = (
  id: string,
  label: string,
  accelerator: string | null,
  needsProject: boolean,
): Row => ({
  kind: "item",
  item: { id, label, accelerator, needsProject, native: false },
});

const TABLE = [
  {
    label: "File",
    rows: [
      item("open_project", "Open Project…", "CmdOrCtrl+O", false),
      { kind: "separator" },
      item("save", "Save", "CmdOrCtrl+S", true),
      item("quit", "Quit", "CmdOrCtrl+Q", false),
    ],
  },
  { label: "Edit", rows: [item("undo", "Undo", "CmdOrCtrl+Z", true)] },
  { label: "View", rows: [item("zoom_in", "Zoom in", "CmdOrCtrl+=", false)] },
  { label: "Help", rows: [item("about", "About Lazuli", null, false)] },
];

async function mockMenu(page: Page, hasProject: boolean) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript(
    ([table, has]) => {
      const w = window as unknown as {
        __lazuliMockIPC: (cb: (cmd: string, args: unknown) => unknown) => void;
        __calls: string[];
      };
      w.__calls = [];
      const fixed: Record<string, unknown> = {
        launch_report: [],
        recent_projects: [],
        prefs_get: { theme: "system", zoom: null },
        menu_table: table,
        menu_state: { hasProject: has, theme: "system", recents: [] },
      };
      w.__lazuliMockIPC((cmd, args) => {
        if (cmd === "menu_invoke") w.__calls.push((args as { id: string }).id);
        return fixed[cmd];
      });
    },
    [TABLE, hasProject] as const,
  );
}

const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __calls: string[] }).__calls);

test.beforeEach(async ({ page }) => {
  await mockMenu(page, false);
});

test("the bar has File, Edit, View and Help, and an item runs menu_invoke", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("menubar")).toBeVisible();
  for (const name of ["File", "Edit", "View", "Help"]) {
    await expect(page.getByRole("menuitem", { name, exact: true })).toBeVisible();
  }
  await page.getByRole("menuitem", { name: "File", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: /^Save/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.getByRole("menuitem", { name: /^Open Project/ }).click();
  expect(await calls(page)).toEqual(["open_project"]);
});

test("Alt+F opens File, arrows move, Escape closes it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("menubar")).toBeVisible();
  await page.keyboard.press("Alt+f");
  await expect(page.getByRole("menu", { name: "File" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /^Open Project/ })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu", { name: "File" })).toHaveCount(0);
});

test("a shortcut reaches menu_invoke from the page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("menubar")).toBeVisible();
  await page.keyboard.press("Control+o");
  await expect.poll(() => calls(page)).toEqual(["open_project"]);
});
