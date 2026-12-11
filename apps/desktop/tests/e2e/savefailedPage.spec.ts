import { expect, type Page, test } from "@playwright/test";
import {
  dialogView,
  insertAtCursor,
  saveDialogCalls,
  saveStatus,
  stubSaveDialog,
} from "../smoke/savefailedPage";
import { MOCK_BUNDLE } from "./global-setup";

// Runs the page-side helpers of tests/smoke/savefailed.spec.ts against the mocked UI, so their
// selectors and the Save a copy stub are proved before the smoke suite runs the built app in CI.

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

async function mockCore(page: Page) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript((project) => {
    const w = window as unknown as {
      __lazuliMockIPC: (
        cb: (cmd: string, args: Record<string, unknown>) => unknown,
        options?: { shouldMockEvents: boolean },
      ) => void;
      __TAURI_INTERNALS__: object;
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
    w.__lazuliMockIPC(
      (cmd, args) => {
        if (["save_copy", "snapshot_write", "flush_done"].includes(cmd)) {
          w.__calls.push({ cmd, args });
        }
        switch (cmd) {
          case "document_open":
            return { text: "The lantern swung.", hash: "h0" };
          case "document_save":
            throw { kind: "Io" };
          case "document_close":
          case "save_copy":
          case "snapshot_write":
          case "flush_done":
          case "project_close":
            return null;
          case "plugin:dialog|save":
            throw new Error("the native dialog must be stubbed");
          default:
            return fixed[cmd];
        }
      },
      { shouldMockEvents: true },
    );
    // Make the mock the shape Tauri 2 has on Linux: `window.__TAURI_INTERNALS__` and its `invoke` are
    // read-only and cannot be redefined, and `invoke` reaches Rust through a bare `fetch` to
    // `ipc://localhost/<encoded command>` whose answer is a response with a `Tauri-Response` header.
    // Here the page's own fetch answers those requests from the mock.
    const internals = w.__TAURI_INTERNALS__ as {
      invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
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
  }, view);
}

const calls = (page: Page, cmd: string) =>
  page.evaluate(
    (name) => (window as unknown as { __calls: Call[] }).__calls.filter((c) => c.cmd === name),
    cmd,
  );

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
  expect(shown?.buttons).toEqual(["Keep editing", "Save a copy…", "Retry"]);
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
  await page.evaluate(() =>
    (window as unknown as { __lazuliEmit: (e: string, p: unknown) => Promise<void> }).__lazuliEmit(
      "flush-request",
      { token: 3 },
    ),
  );
  await expect
    .poll(() => page.evaluate(dialogView).then((v) => v?.buttons.includes("Close anyway")))
    .toBe(true);
  expect((await calls(page, "flush_done"))[0]?.args).toEqual({ token: 3, ok: false });
});
