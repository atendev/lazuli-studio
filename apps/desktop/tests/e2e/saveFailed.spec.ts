import { expect, type Page, test } from "@playwright/test";
import {
  dialogView,
  insertAtCursor,
  saveDialogCalls,
  saveStatus,
  stubSaveDialog,
} from "../smoke/savefailedPage";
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

/** A core stand-in for a read-only Project: every save fails, `snapshot_write` can be made to fail too. */
const mockCore = (page: Page, snapshotWorks = true) =>
  mockTauri(page, {
    window_project: view,
    restore_state_set: null,
    document_open: { text: "The lantern swung.", hash: "h0" },
    document_save: { __reject: { kind: "Io", message: "Read-only file system (os error 30)" } },
    document_close: null,
    snapshot_write: snapshotWorks ? null : { __reject: { kind: "Io" } },
    project_close: null,
    flush_done: null,
    save_copy: null,
    reveal_saved_copy: null,
    "plugin:dialog|save": "/tmp/copies/Chapter 3 copy.md",
  });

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
  expect((await calls(page, "reveal_saved_copy"))[0]?.args).toEqual({});
});

// Runs the page-side helpers of tests/smoke/savefailed.spec.ts against the mocked UI, so their
// selectors and the Save a copy stub are proved before the smoke suite runs the built app in CI.

async function mockHelperCore(page: Page) {
  await mockTauri(page, {
    window_project: view,
    restore_state_set: null,
    document_open: { text: "The lantern swung.", hash: "h0" },
    document_save: { __reject: { kind: "Io" } },
    document_close: null,
    save_copy: null,
    snapshot_write: null,
    flush_done: null,
    project_close: null,
    "plugin:dialog|save": { __reject: "the native dialog must be stubbed" },
  });
  await page.addInitScript(() => {
    // Make the mock the shape Tauri 2 has on Linux: `window.__TAURI_INTERNALS__` and its `invoke` are
    // read-only and cannot be redefined, and `invoke` reaches Rust through a bare `fetch` to
    // `ipc://localhost/<encoded command>` whose answer is a response with a `Tauri-Response` header.
    // Here the page's own fetch answers those requests from the mock.
    const { __TAURI_INTERNALS__: internals } = window as unknown as {
      __TAURI_INTERNALS__: {
        invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
      };
    };
    const mockInvoke = internals.invoke.bind(internals);
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.startsWith("ipc://localhost/")) return realFetch(input, init);
      const cmd = decodeURIComponent(url.slice("ipc://localhost/".length));
      const args = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      const reply = (ok: boolean) => (value: unknown) =>
        new Response(JSON.stringify(value ?? null), {
          headers: {
            "Content-Type": "application/json",
            "Tauri-Response": ok ? "ok" : "err",
          },
        });
      return mockInvoke(cmd, args).then(reply(true), reply(false));
    };
    const viaFetch = (cmd: string, args: Record<string, unknown> = {}) =>
      window
        .fetch(`ipc://localhost/${encodeURIComponent(cmd)}`, {
          method: "POST",
          body: JSON.stringify(args),
        })
        .then(async (response) => {
          const value = await response.json();
          if (response.headers.get("Tauri-Response") === "ok") return value;
          throw value;
        });
    Object.defineProperty(internals, "invoke", {
      value: viaFetch,
      writable: false,
      configurable: false,
    });
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      value: internals,
      writable: false,
      configurable: false,
    });
  });
}

test("the helpers read the Save failed dialog, and the stub answers only the save dialog request", async ({
  page,
}) => {
  await mockHelperCore(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Chapter 3", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("The lantern swung.");
  expect(await page.evaluate(dialogView)).toBeNull();

  await box.click();
  await page.keyboard.press("ControlOrMeta+End");
  expect(await page.evaluate(insertAtCursor, " Mine.")).toBe(true);
  await expect.poll(() => page.evaluate(dialogView).then((v) => v?.title)).toBe("Save failed");
  const shown = await page.evaluate(dialogView);
  expect(shown?.text).toContain("Chapter 3.md");
  expect(shown?.buttons).toEqual(["Save a copy…", "Keep editing", "Retry"]);
  expect(await page.evaluate(saveStatus)).toBe("Not saved");

  await page.getByRole("button", { name: "Retry" }).click();
  await expect
    .poll(() => page.evaluate(dialogView).then((v) => v?.alerts[0] ?? ""))
    .toMatch(/Still can.t save/);

  expect(await page.evaluate(stubSaveDialog, "/tmp/copies/Chapter 3 copy.md")).toBe("");
  await page.getByRole("button", { name: "Save a copy…" }).click();
  await expect
    .poll(() => page.evaluate(dialogView).then((v) => v?.text ?? ""))
    .toContain("/tmp/copies/Chapter 3 copy.md");
  const copies = await calls(page, "save_copy");
  expect(copies).toHaveLength(1);
  expect(copies[0]?.args).toEqual({
    text: "The lantern swung. Mine.",
    destPath: "/tmp/copies/Chapter 3 copy.md",
  });
  const asked = await page.evaluate(saveDialogCalls);
  expect(asked).toHaveLength(1);
  expect(JSON.stringify(asked[0]?.args)).toContain("Chapter 3");

  // Other commands still reach the real IPC after the stub: a quit stops, so Close anyway shows.
  await emit(page, "flush-request", { token: 3 });
  await expect
    .poll(() => page.evaluate(dialogView).then((v) => v?.buttons.includes("Close anyway")))
    .toBe(true);
  expect((await calls(page, "flush_done"))[0]?.args).toEqual({ token: 3, ok: false });
});
