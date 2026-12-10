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
    manuscript: [
      {
        id: "part",
        name: "Part One",
        children: [{ id: "doc1", name: "Opening.md", children: null }],
      },
    ],
    research: [],
    trash: [],
    missing: [],
  },
  restore: { expanded: ["part"] },
};

/** A core stand-in that serves one Document, `Opening`, with a repeated word, and records every document command. */
async function mockEditor(page: Page) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript((project: Record<string, unknown>) => {
    const w = window as unknown as {
      __lazuliMockIPC: (cb: (cmd: string, args: Record<string, unknown>) => unknown) => void;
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
    w.__lazuliMockIPC((cmd, args) => {
      if (cmd === "document_open") {
        w.__calls.push({ cmd, args });
        return { text: "The lantern swung. A lantern glowed.\nAnother lantern.", hash: "h0" };
      }
      if (cmd === "document_save") {
        w.__calls.push({ cmd, args });
        return { result: "Saved", hash: `h${++saves}` };
      }
      if (cmd === "document_close") {
        w.__calls.push({ cmd, args });
        return null;
      }
      return fixed[cmd];
    });
  }, view);
}

const calls = (page: Page, cmd: string) =>
  page.evaluate(
    (name) => (window as unknown as { __calls: Call[] }).__calls.filter((c) => c.cmd === name),
    cmd,
  );

const ORIGINAL = "The lantern swung. A lantern glowed.\nAnother lantern.";
const REPLACED = "The beacon swung. A beacon glowed.\nAnother beacon.";

test("find a word, replace all, the save holds the replaced text, and one undo restores the original", async ({
  page,
}) => {
  await mockEditor(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Opening", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("The lantern swung.");
  await box.click();

  await page.keyboard.press("ControlOrMeta+f");
  const card = page.getByRole("search", { name: "Find and replace" });
  await expect(card).toBeVisible();
  await page.keyboard.type("lantern");
  await expect(card.getByText("1 of 3")).toBeVisible();

  await page.keyboard.press("ControlOrMeta+h");
  await page.keyboard.type("beacon");
  await card.getByRole("button", { name: "Replace all" }).click();
  await expect(box).toContainText("The beacon swung.");

  await expect
    .poll(async () => (await calls(page, "document_save")).length, { timeout: 5000 })
    .toBe(1);
  const [save] = await calls(page, "document_save");
  expect(save?.args).toEqual({ id: "doc1", baseHash: "h0", text: REPLACED });

  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(box).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(box).toContainText("The lantern swung.");
  await expect(box).not.toContainText("beacon");

  await expect
    .poll(async () => (await calls(page, "document_save")).length, { timeout: 5000 })
    .toBe(2);
  const saves = await calls(page, "document_save");
  expect(saves[1]?.args).toEqual({ id: "doc1", baseHash: "h1", text: ORIGINAL });
});
