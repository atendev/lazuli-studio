import { expect, type Page, test } from "@playwright/test";
import { calls, emit, mockTauri } from "./mock";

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

/**
 * A core stand-in for one Document. The first save finds an overlapping outside edit and
 * answers Conflict; `document_resolve` answers Resolved with the text of the chosen side.
 */
async function mockCore(page: Page) {
  await mockTauri(page, {
    window_project: view,
    restore_state_set: null,
    document_open: { text: "The lantern swung.", hash: "h0" },
    document_close: null,
    document_recreate: { text: "The lantern swung.", hash: "h-new" },
    snapshot_write: null,
  });
  await page.addInitScript(() => {
    let saves = 0;
    window.__handlers = {
      ...window.__handlers,
      document_save: () =>
        ++saves === 1
          ? { result: "Conflict", diskText: "The lantern fell.", diskHash: "h-disk" }
          : { result: "Saved", hash: `h${saves}` },
      document_resolve: (args) =>
        args.choice === "UseDisk"
          ? { result: "Resolved", text: "The lantern fell.", hash: "h-disk" }
          : { result: "Resolved", text: args.mineText, hash: "h-mine" },
    };
  });
}

/** Opens Chapter 3, types, and waits until the first save has opened the dialog. */
async function conflict(page: Page) {
  await mockCore(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Chapter 3", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("The lantern swung.");
  await box.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(" Mine.");
  const dialog = page.getByRole("dialog", { name: "File changed outside Lazuli" });
  await expect(dialog).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole("status")).toHaveText("Changed outside Lazuli");
  await expect(page.getByRole("button", { name: "Keep mine" })).toBeFocused();
  return { box, dialog };
}

test("Keep mine sends the shown disk hash and leaves the typed text saved", async ({ page }) => {
  const { box, dialog } = await conflict(page);
  await page.getByRole("button", { name: "Keep mine" }).click();
  await expect(dialog).toBeHidden();
  const [resolve] = await calls(page, "document_resolve");
  expect(resolve?.args).toEqual({
    id: "doc1",
    diskHash: "h-disk",
    mineText: "The lantern swung. Mine.",
    choice: "KeepMine",
  });
  await expect(box).toContainText("The lantern swung. Mine.");
  await expect(page.getByRole("status")).toHaveText("Saved");
});

test("Keep the other version puts the outside text in the editor", async ({ page }) => {
  const { box, dialog } = await conflict(page);
  await page.getByRole("button", { name: "Keep the other version" }).click();
  await expect(dialog).toBeHidden();
  const [resolve] = await calls(page, "document_resolve");
  expect(resolve?.args).toMatchObject({ diskHash: "h-disk", choice: "UseDisk" });
  await expect(box).toHaveText("The lantern fell.");
  await expect(page.getByRole("status")).toHaveText("Saved");
});

test("a second outside change updates the one dialog and the choice sends the newest hash", async ({
  page,
}) => {
  await conflict(page);
  await emit(page, "document-changed", { id: "doc1", text: "The lantern broke.", hash: "h-disk2" });
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.getByRole("button", { name: "Keep mine" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const [resolve] = await calls(page, "document_resolve");
  expect(resolve?.args).toMatchObject({ diskHash: "h-disk2", choice: "KeepMine" });
});

test("a missing Document keeps the typed text, snapshots it and Recreate file writes it back", async ({
  page,
}) => {
  const { box } = await conflict(page);
  await emit(page, "document-missing", { id: "doc1" });
  await expect(page.getByRole("button", { name: "Recreate file" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const [snap] = await calls(page, "snapshot_write");
  expect(snap?.args).toEqual({ id: "doc1", text: "The lantern swung. Mine.", reason: "Deleted" });

  await page.getByRole("button", { name: "Recreate file" }).click();
  expect(await calls(page, "document_recreate")).toHaveLength(1);
  await expect(box).toContainText("The lantern swung. Mine.");
  await expect
    .poll(async () => (await calls(page, "document_save")).length, { timeout: 5000 })
    .toBeGreaterThan(1);
  const saves = await calls(page, "document_save");
  expect(saves[saves.length - 1]?.args).toEqual({
    id: "doc1",
    baseHash: "h-new",
    text: "The lantern swung. Mine.",
  });
});

test("the core's binder-changed after document-missing keeps the missing pane and the typed text", async ({
  page,
}) => {
  const { box } = await conflict(page);
  await emit(page, "document-missing", { id: "doc1" });
  await expect(page.getByRole("button", { name: "Recreate file" })).toBeVisible();

  // The core follows document_missing with the reconciled tree: the Document left the Manuscript
  // list and joined `missing`.
  await emit(page, "binder-changed", {
    tree: {
      manuscript: [],
      research: [],
      trash: [],
      missing: [{ id: "doc1", path: "Manuscript/Chapter 3.md", parent: "manuscript", index: 0 }],
    },
  });
  await expect(page.getByRole("treeitem", { name: "Chapter 3", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Recreate file" })).toBeVisible();
  await expect(page.getByText("“Chapter 3.md” is missing")).toBeVisible();
  expect(await calls(page, "document_close")).toHaveLength(0);

  await page.getByRole("button", { name: "Recreate file" }).click();
  expect(await calls(page, "document_recreate")).toHaveLength(1);
  // The file is back, so the core reconciles it into the tree under the same id.
  await emit(page, "binder-changed", {
    tree: {
      manuscript: [{ id: "doc1", name: "Chapter 3.md", children: null }],
      research: [],
      trash: [],
      missing: [],
    },
  });
  await expect(box).toContainText("The lantern swung. Mine.");
  await expect(page.getByRole("button", { name: "Recreate file" })).toHaveCount(0);
  await expect(page.getByRole("treeitem", { name: "Chapter 3", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("the dialog says what happened in plain words and Escape leaves it open", async ({ page }) => {
  const { dialog } = await conflict(page);
  await expect(dialog).toContainText("Another program changed “Chapter 3");
  await expect(dialog).toContainText("Choose one to keep writing.");
  await expect(dialog).not.toContainText("same lines");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
});
