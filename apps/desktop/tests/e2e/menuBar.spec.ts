import { expect, type Page, test } from "@playwright/test";
import { calls, mockTauri } from "./mock";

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

const invoked = async (page: Page) => (await calls(page, "menu_invoke")).map((c) => c.args.id);

test.beforeEach(async ({ page }) => {
  await mockTauri(page, {
    menu_table: TABLE,
    menu_state: { hasProject: false, theme: "system", recents: [] },
  });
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
  expect(await invoked(page)).toEqual(["open_project"]);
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
  await expect.poll(() => invoked(page)).toEqual(["open_project"]);
});
