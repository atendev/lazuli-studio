import { expect, type Page, test } from "@playwright/test";
import {
  dialogView,
  insertAtCursor,
  saveDialogCalls,
  saveStatus,
  stubSaveDialog,
} from "../smoke/savefailedPage";
import { calls, emit, mockTauri } from "./mock";

// Runs the page-side helpers of tests/smoke/savefailed.spec.ts against the mocked UI, so their
// selectors and the Save a copy stub are proved before the smoke suite runs the built app in CI.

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

async function mockCore(page: Page) {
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
  await mockCore(page);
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
