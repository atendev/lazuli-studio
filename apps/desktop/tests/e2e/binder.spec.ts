import { expect, type Page, test } from "@playwright/test";
import { announce, calls, holdOpen, mockBinder, releaseOpen } from "./binder-mock";

const view = {
  path: "/tmp/lazuli-e2e/My Novel",
  name: "My Novel",
  format: 1,
  labels: [],
  statuses: [],
  tree: { manuscript: [], research: [], trash: [], missing: [] },
  restore: null,
};

const row = (page: Page, name: string) =>
  page
    .getByRole("treeitem", { name, exact: true })
    .or(page.locator("[role=treeitem]", { hasText: name }))
    .first();

async function addDocument(page: Page, section: string) {
  await page.getByRole("button", { name: `New in ${section}` }).click();
  await page.getByRole("menuitem", { name: "New Document" }).click();
}

async function rename(page: Page, from: string, to: string) {
  await row(page, from).dblclick();
  const field = page.getByRole("textbox", { name: "Name" });
  await field.fill(to);
  await field.press("Enter");
  await expect(row(page, to)).toBeVisible();
}

const names = (page: Page) => page.locator("[role=treeitem][data-kind] .bt").allTextContents();

test("add, rename, reorder, trash and put back a Document", async ({ page }) => {
  await mockBinder(page, view);
  await page.goto("/");
  await expect(page.getByRole("tree", { name: "Binder" })).toBeVisible();

  await addDocument(page, "Manuscript");
  await expect(row(page, "Untitled")).toHaveAttribute("aria-selected", "true");
  await rename(page, "Untitled", "Chapter 1");
  await addDocument(page, "Manuscript");
  await rename(page, "Untitled", "Chapter 2");
  expect(await names(page)).toEqual(["Chapter 2", "Chapter 1"]);

  await row(page, "Chapter 1").dragTo(row(page, "Chapter 2"), { targetPosition: { x: 40, y: 2 } });
  await expect.poll(() => names(page)).toEqual(["Chapter 1", "Chapter 2"]);
  const move = (await calls(page)).filter((c) => c.cmd === "item_move");
  expect(move).toHaveLength(1);
  expect(move[0]?.args).toMatchObject({ parent: { section: "manuscript" }, index: 0 });

  await row(page, "Chapter 1").click();
  await page.getByRole("tree", { name: "Binder" }).press("Delete");
  await expect.poll(() => names(page)).toEqual(["Chapter 2", "Chapter 1"]);
  await expect(row(page, "Chapter 1")).toHaveClass(/dim/);

  await row(page, "Chapter 1").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Put Back" }).click();
  await expect.poll(() => names(page)).toEqual(["Chapter 1", "Chapter 2"]);
  await expect(row(page, "Chapter 1")).not.toHaveClass(/dim/);
  expect((await calls(page)).map((c) => c.cmd)).toEqual([
    "item_create",
    "item_rename",
    "item_create",
    "item_rename",
    "item_move",
    "item_trash",
    "item_put_back",
  ]);
});

test("a Document dropped on the Trash is trashed, never moved", async ({ page }) => {
  await mockBinder(page, view);
  await page.goto("/");
  await addDocument(page, "Manuscript");
  await row(page, "Untitled").dragTo(page.getByRole("treeitem", { name: "Trash", exact: true }));
  await expect(row(page, "Untitled")).toHaveClass(/dim/);
  const sent = (await calls(page)).map((c) => c.cmd);
  expect(sent).toContain("item_trash");
  expect(sent).not.toContain("item_move");
});

test("Enter on an invalid name keeps the field open and shows the hint", async ({ page }) => {
  await mockBinder(page, view);
  await page.goto("/");
  await addDocument(page, "Manuscript");
  await row(page, "Untitled").dblclick();
  const field = page.getByRole("textbox", { name: "Name" });
  await field.fill("Part 1: Draft");
  await expect(page.getByRole("alert")).toContainText("can't contain :");
  await field.press("Enter");
  await expect(field).toBeVisible();
  await field.press("Escape");
  await expect(field).toHaveCount(0);
  expect((await calls(page)).filter((c) => c.cmd === "item_rename")).toHaveLength(0);
});

test("clicking away from an invalid name keeps the field open with the text", async ({ page }) => {
  await mockBinder(page, view);
  await page.goto("/");
  await addDocument(page, "Manuscript");
  await row(page, "Untitled").dblclick();
  const field = page.getByRole("textbox", { name: "Name" });
  await field.fill("Part 1: Draft");
  await page.locator(".brow.sec").first().click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("Part 1: Draft");
  await expect(page.getByRole("alert")).toContainText("can't contain :");
  await field.press("Escape");
  await expect(field).toHaveCount(0);
  expect((await calls(page)).filter((c) => c.cmd === "item_rename")).toHaveLength(0);
});

test("a binder-changed event replaces the whole tree and keeps the selection", async ({ page }) => {
  await mockBinder(page, view);
  await page.goto("/");
  await addDocument(page, "Manuscript");
  await rename(page, "Untitled", "Chapter 1");
  await addDocument(page, "Research");
  await rename(page, "Untitled", "Notes");
  await row(page, "Chapter 1").click();
  await expect(row(page, "Chapter 1")).toHaveAttribute("aria-selected", "true");

  await announce(page);
  await expect(row(page, "Chapter 1")).toHaveAttribute("aria-selected", "true");
  await expect(row(page, "Notes")).toHaveAttribute("aria-selected", "false");
  expect(await names(page)).toEqual(["Chapter 1", "Notes"]);
});

test("Escape closes the New menu and the context menu", async ({ page }) => {
  await mockBinder(page, view);
  await page.goto("/");
  await page.getByRole("button", { name: "New in Research" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);

  await page.getByRole("treeitem", { name: "Manuscript", exact: true }).click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test("a Document the core names with .md shows by its title and opens in the editor", async ({
  page,
}) => {
  await mockBinder(page, view);
  await page.goto("/");
  await addDocument(page, "Manuscript");
  await rename(page, "Untitled", "Chapter 1");
  await expect(row(page, "Chapter 1")).toHaveAttribute("data-kind", "document");
  await expect(page.getByRole("textbox", { name: "Document text" })).toBeVisible();
  expect(await names(page)).toEqual(["Chapter 1"]);
  const sent = (await calls(page)).find((c) => c.cmd === "item_rename");
  expect(sent?.args.name).toBe("Chapter 1");
});

test("a Document that finishes opening after a rename started leaves the rename field open", async ({
  page,
}) => {
  await mockBinder(page, view);
  await page.goto("/");
  await expect(page.getByRole("tree", { name: "Binder" })).toBeVisible();
  await holdOpen(page);

  await addDocument(page, "Manuscript");
  // The row is there but its open has not been answered, so the writer starts renaming at once.
  await row(page, "Untitled").dblclick();
  const field = page.getByRole("textbox", { name: "Name" });
  await expect(field).toBeFocused();

  // The open is answered while the field has the focus. The editor must not take it.
  await expect
    .poll(() =>
      page.evaluate(() => typeof (window as never as { __releaseOpen?: unknown }).__releaseOpen),
    )
    .toBe("function");
  await releaseOpen(page);
  // No signal says the page has handled the answer, so give its promise chain a few frames.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await page.waitForTimeout(200);
  await expect(field).toBeFocused();
  await field.fill("Chapter 1");
  await field.press("Enter");
  await expect(row(page, "Chapter 1")).toBeVisible();
});

test("a new Project shows a quiet row in each empty section, and the keyboard walks the rows", async ({
  page,
}) => {
  await mockBinder(page, view);
  await page.goto("/");
  await expect(page.getByText("Nothing here yet")).toHaveCount(2);
  await expect(page.getByText("Trash is empty")).toBeVisible();

  await addDocument(page, "Manuscript");
  await expect(page.getByText("Nothing here yet")).toHaveCount(1);
  await page.getByRole("tree", { name: "Binder" }).focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("End");
  await expect(row(page, "Untitled")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveCount(0);
});
