import { expect, type Page, test } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

type Call = { cmd: string; args: Record<string, unknown> };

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
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript((project: Record<string, unknown>) => {
    const w = window as unknown as {
      __lazuliMockIPC: (
        cb: (cmd: string, args: Record<string, unknown>) => unknown,
        options?: { shouldMockEvents: boolean },
      ) => void;
      __calls: Call[];
    };
    w.__calls = [];
    let saves = 0;
    const fixed: Record<string, unknown> = {
      window_project: project,
      launch_report: [],
      recent_projects: [],
      prefs_get: { theme: "system", zoom: null },
      restore_state_set: null,
    };
    const recorded = new Set([
      "document_open",
      "document_save",
      "document_close",
      "document_resolve",
      "document_recreate",
      "snapshot_write",
    ]);
    w.__lazuliMockIPC(
      (cmd, args) => {
        if (recorded.has(cmd)) w.__calls.push({ cmd, args });
        switch (cmd) {
          case "document_open":
            return { text: "The lantern swung.", hash: "h0" };
          case "document_save":
            return ++saves === 1
              ? { result: "Conflict", diskText: "The lantern fell.", diskHash: "h-disk" }
              : { result: "Saved", hash: `h${saves}` };
          case "document_close":
            return null;
          case "document_resolve":
            return args.choice === "UseDisk"
              ? { result: "Resolved", text: "The lantern fell.", hash: "h-disk" }
              : { result: "Resolved", text: args.mineText, hash: "h-mine" };
          case "document_recreate":
            return { text: "The lantern swung.", hash: "h-new" };
          case "snapshot_write":
            return null;
          default:
            return fixed[cmd];
        }
      },
      { shouldMockEvents: true },
    );
  }, view);
}

const calls = (page: Page, cmd: string) =>
  page.evaluate(
    (name) => (window as unknown as { __calls: Call[] }).__calls.filter((c) => c.cmd === name),
    cmd,
  );

const emit = (page: Page, event: string, payload: unknown) =>
  page.evaluate(
    ([name, data]) =>
      (
        window as unknown as { __lazuliEmit: (e: string, p: unknown) => Promise<void> }
      ).__lazuliEmit(name as string, data),
    [event, payload],
  );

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
