import { expect, type Page, test } from "@playwright/test";
import { calls, emit, mockTauri } from "./mock";

type Answers = Record<string, unknown>;
type Tree = ReturnType<typeof view>["tree"];

const doc = (id: string, name: string) => ({ id, name, children: null });

const view = (name: string, trash: ReturnType<typeof doc>[] = []) => ({
  path: `/tmp/lazuli-e2e/${name}`,
  name,
  format: 1,
  labels: [],
  statuses: [],
  tree: {
    manuscript: [doc("a", "Chapter 1.md"), doc("b", "Chapter 2.md")],
    research: [],
    trash,
    missing: [],
  },
  restore: null,
});

/** `answers` is the fixed reply per command, and Documents come from `texts` by id. */
async function mockCore(page: Page, answers: Answers, texts: Record<string, string> = {}) {
  await mockTauri(page, {
    window_project: null,
    restore_state_set: null,
    document_close: null,
    ...answers,
  });
  await page.addInitScript(
    ([project, bodies]: [{ tree: Tree } | undefined, Record<string, string>]) => {
      let saves = 0;
      const trashed = (trash: (items: Tree["trash"]) => Tree["trash"]) => {
        const tree = (project as { tree: Tree }).tree;
        void window.__lazuliEmit("binder-changed", {
          tree: { ...tree, trash: trash(tree.trash) },
        });
      };
      window.__handlers = {
        ...window.__handlers,
        document_open: (args) => ({ text: bodies[String(args.id)] ?? "", hash: "h0" }),
        document_save: () => ({ result: "Saved", hash: `h${++saves}` }),
        trash_empty: () => {
          trashed(() => []);
          return 1;
        },
        trash_remove: (args) => {
          trashed((items) => items.filter((item) => (item as { id: string }).id !== args.id));
          return null;
        },
      };
    },
    [answers.window_project, texts] as [{ tree: Tree } | undefined, Record<string, string>],
  );
}

test("Open project picks a folder, opens the Project in this window and lists it as recent", async ({
  page,
}) => {
  await mockCore(page, {
    "plugin:dialog|open": "/tmp/lazuli-e2e/My Novel",
    project_open: { kind: "opened", view: view("My Novel") },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Open project…" }).click();

  await expect(page).toHaveTitle("My Novel");
  await expect(page.getByRole("tree", { name: "Binder" })).toBeVisible();
  await expect(page.getByRole("treeitem", { name: "Chapter 1", exact: true })).toBeVisible();
  const [open] = await calls(page, "project_open");
  expect(open?.args).toEqual({ path: "/tmp/lazuli-e2e/My Novel" });
  expect((await calls(page, "recent_projects")).length).toBeGreaterThan(1);
});

test("a recent Project opens from the start screen, and one already open keeps the start screen", async ({
  page,
}) => {
  await mockCore(page, {
    recent_projects: ["/tmp/lazuli-e2e/My Novel"],
    project_open: { kind: "alreadyOpen" },
  });
  await page.goto("/");
  await page.getByRole("button", { name: /My Novel/ }).click();
  await expect.poll(async () => (await calls(page, "project_open")).length).toBe(1);
  await expect(page.getByRole("button", { name: "Open project…" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Delete on a Trash row asks, then removes only that row", async ({ page }) => {
  await mockCore(
    page,
    { window_project: view("My Novel", [doc("t", "Old draft.md"), doc("u", "Other.md")]) },
    { t: "Cut scene." },
  );
  await page.goto("/");
  const tree = page.getByRole("tree", { name: "Binder" });
  const old = page.getByRole("treeitem", { name: "Old draft" });
  await old.click();
  await expect(page.getByRole("textbox", { name: "Document text" })).toContainText("Cut scene.");
  await expect(tree).toBeFocused();
  await page.keyboard.press("Delete");
  const dialog = page.getByRole("dialog", { name: "Remove this item?" });
  await expect(dialog).toContainText("Move “Old draft” from “My Novel” to your system trash");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect((await calls(page, "trash_remove")).length).toBe(0);
  await expect(tree).toBeFocused();
  await page.keyboard.press("Delete");
  await dialog.getByRole("button", { name: "Move to system trash" }).click();
  await expect.poll(async () => (await calls(page, "trash_remove")).length).toBe(1);
  expect((await calls(page, "trash_empty")).length).toBe(0);
  await expect(page.getByRole("treeitem", { name: "Old draft" })).toHaveCount(0);
  await expect(page.getByRole("treeitem", { name: "Other" })).toBeVisible();
  await expect(tree).toBeFocused();
});

test("Empty Trash asks in the in-app dialog and the Trash empties", async ({ page }) => {
  await mockCore(page, { window_project: view("My Novel", [doc("t", "Old draft.md")]) });
  await page.goto("/");
  const trash = page.getByRole("treeitem", { name: "Trash", exact: true });
  await expect(page.getByRole("treeitem", { name: "Old draft" })).toBeVisible();

  await trash.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Empty Trash…" }).click();
  const dialog = page.getByRole("dialog", { name: "Empty the Trash?" });
  await expect(dialog).toContainText("Move 1 item from “My Novel” to your system trash");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect((await calls(page, "trash_empty")).length).toBe(0);
  await expect(page.getByRole("treeitem", { name: "Old draft" })).toBeVisible();
  await trash.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Empty Trash…" }).click();
  await dialog.getByRole("button", { name: "Move 1 item to system trash" }).click();
  await expect.poll(async () => (await calls(page, "trash_empty")).length).toBe(1);
  await expect(page.getByRole("treeitem", { name: "Old draft" })).toHaveCount(0);
  await expect(page.getByRole("treeitem", { name: "Chapter 1", exact: true })).toBeVisible();
  await expect(page.getByRole("treeitem", { name: "Chapter 2", exact: true })).toBeVisible();
});

test("switching Documents saves the typed text first, then shows the other Document", async ({
  page,
}) => {
  await mockCore(
    page,
    { window_project: view("My Novel") },
    {
      a: "First chapter.",
      b: "Second chapter.",
    },
  );
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Chapter 1", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("First chapter.");
  await expect(page.getByRole("navigation", { name: "Path" })).toContainText("Chapter 1");

  await box.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" More.");
  await page.getByRole("treeitem", { name: "Chapter 2", exact: true }).click();

  await expect(box).toContainText("Second chapter.");
  await expect(box).not.toContainText("More.");
  await expect(page.getByRole("navigation", { name: "Path" })).toContainText("Chapter 2");
  const [save] = await calls(page, "document_save");
  expect(save?.args).toMatchObject({ id: "a", text: "First chapter. More." });

  const order = await page.evaluate(() =>
    window.__calls
      .filter((c) => ["document_open", "document_save"].includes(c.cmd))
      .map((c) => `${c.cmd}:${c.args.id as string}`),
  );
  expect(order).toEqual(["document_open:a", "document_save:a", "document_open:b"]);

  await page.getByRole("treeitem", { name: "Chapter 1", exact: true }).click();
  await expect(box).toContainText("First chapter.");
});

test("a theme and zoom chosen in the menu reach the open window without a reload", async ({
  page,
}) => {
  await mockCore(page, { window_project: view("My Novel") });
  await page.goto("/");
  await expect(page.getByRole("tree", { name: "Binder" })).toBeVisible();
  const size = () =>
    page.evaluate(() => document.documentElement.style.getPropertyValue("--lz-ms-size"));
  await expect.poll(size).toBe("18px");

  await emit(page, "prefs-changed", { theme: "dark", zoom: 1.5 });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(size).toBe("27px");

  await emit(page, "prefs-changed", { theme: "light", zoom: null });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(size).toBe("18px");

  await emit(page, "prefs-changed", { theme: "system", zoom: null });
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
});
