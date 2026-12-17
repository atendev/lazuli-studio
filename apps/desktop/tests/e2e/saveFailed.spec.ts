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

/** A core stand-in for a read-only Project: every save fails, `snapshot_write` can be made to fail too. */
async function mockCore(page: Page, snapshotWorks = true) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript(
    ([project, snapshotOk]) => {
      const w = window as unknown as {
        __lazuliMockIPC: (
          cb: (cmd: string, args: Record<string, unknown>) => unknown,
          options?: { shouldMockEvents: boolean },
        ) => void;
        __calls: Call[];
      };
      w.__calls = [];
      const fixed: Record<string, unknown> = {
        window_project: project,
        launch_report: [],
        recent_projects: [],
        prefs_get: { theme: "system", zoom: null },
        restore_state_set: null,
      };
      const recorded = new Set([
        "document_save",
        "snapshot_write",
        "project_close",
        "flush_done",
        "save_copy",
        "reveal_saved_copy",
      ]);
      w.__lazuliMockIPC(
        (cmd, args) => {
          if (recorded.has(cmd)) w.__calls.push({ cmd, args });
          switch (cmd) {
            case "document_open":
              return { text: "The lantern swung.", hash: "h0" };
            case "document_save":
              throw { kind: "Io", message: "Read-only file system (os error 30)" };
            case "document_close":
              return null;
            case "snapshot_write":
              if (!snapshotOk) throw { kind: "Io" };
              return null;
            case "project_close":
            case "flush_done":
            case "save_copy":
            case "reveal_saved_copy":
              return null;
            case "plugin:dialog|save":
              return "/tmp/copies/Chapter 3 copy.md";
            default:
              return fixed[cmd];
          }
        },
        { shouldMockEvents: true },
      );
    },
    [view, snapshotWorks] as const,
  );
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

/** Opens Chapter 3, types, and waits for the first failed save to open the dialog. */
async function failing(page: Page) {
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Chapter 3", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("The lantern swung.");
  await box.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(" Mine.");
  const dialog = page.getByRole("dialog", { name: "Save failed" });
  await expect(dialog).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole("status")).toHaveText("Not saved");
  return { box, dialog };
}

test("a failed save keeps the typed text and shows one Save failed dialog", async ({ page }) => {
  await mockCore(page);
  const { box } = await failing(page);
  await expect(page.getByRole("button", { name: "Retry" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Close anyway" })).toHaveCount(0);
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(box).toContainText("The lantern swung. Mine.");
});

test("closing a read-only Project stops, and Close anyway snapshots the text before it closes", async ({
  page,
}) => {
  await mockCore(page);
  const { box } = await failing(page);
  await page.getByRole("button", { name: "Keep editing" }).click();

  await emit(page, "flush-request", { token: 7 });
  const dialog = page.getByRole("dialog", { name: "Save failed" });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("button", { name: "Close anyway" })).toBeVisible();
  await expect.poll(async () => (await calls(page, "flush_done")).length).toBe(1);
  expect((await calls(page, "flush_done"))[0]?.args).toEqual({ token: 7, ok: false });
  expect(await calls(page, "project_close")).toHaveLength(0);
  await expect(box).toContainText("The lantern swung. Mine.");

  await page.getByRole("button", { name: "Close anyway" }).click();
  await expect.poll(async () => (await calls(page, "project_close")).length).toBe(1);
  const snaps = await calls(page, "snapshot_write");
  expect(snaps.at(-1)?.args).toEqual({
    id: "doc1",
    text: "The lantern swung. Mine.",
    reason: "CloseAnyway",
  });
});

test("when the snapshot fails too, the dialog drops Close anyway and the window stays open", async ({
  page,
}) => {
  await mockCore(page, false);
  const { box } = await failing(page);
  await page.getByRole("button", { name: "Keep editing" }).click();
  await emit(page, "flush-request", { token: 8 });
  await page.getByRole("button", { name: "Close anyway" }).click();
  await expect(page.getByRole("button", { name: "Close anyway" })).toHaveCount(0);
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await calls(page, "project_close")).toHaveLength(0);
  await expect(box).toContainText("The lantern swung. Mine.");
});

test("the dialog fits a 340px window, shows the raw reason under Details and Escape keeps editing", async ({
  page,
}) => {
  await mockCore(page);
  await page.setViewportSize({ width: 340, height: 600 });
  const { box, dialog } = await failing(page);
  await expect(dialog.getByText("Details", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Read-only file system (os error 30)")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Copy details" })).toBeVisible();
  const frame = await dialog.boundingBox();
  for (const name of ["Keep editing", "Retry", "Save a copy…"]) {
    const b = await dialog.getByRole("button", { name }).boundingBox();
    expect(b && frame && b.x >= frame.x && b.x + b.width <= frame.x + frame.width).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(box).toContainText("The lantern swung. Mine.");
});

test("Show in folder appears after Save a copy and reveals that copy", async ({ page }) => {
  await mockCore(page);
  const { dialog } = await failing(page);
  await expect(dialog.getByRole("button", { name: "Show in folder" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Save a copy…" }).click();
  await expect(dialog.getByText("/tmp/copies/Chapter 3 copy.md")).toBeVisible();
  await dialog.getByRole("button", { name: "Show in folder" }).click();
  await expect.poll(async () => (await calls(page, "reveal_saved_copy")).length).toBe(1);
  expect((await calls(page, "reveal_saved_copy"))[0]?.args).toBeUndefined();
});
