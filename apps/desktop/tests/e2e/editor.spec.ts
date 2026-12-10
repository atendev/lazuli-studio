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

/** A core stand-in that serves one Document, `Opening`, and records every document command. */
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
        return { text: "The first sentence.", hash: "h0" };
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

test("open a Document, type, and see the save sent, the status bar and the breadcrumb", async ({
  page,
}) => {
  await mockEditor(page);
  await page.goto("/");
  await expect(page.getByText("No Document open")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("");

  await page.getByRole("treeitem", { name: "Opening", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("The first sentence.");
  await expect(page.getByRole("navigation", { name: "Path" })).toHaveText("Part OneOpening");
  await expect(page.getByRole("status")).toHaveText("Saved");
  expect(await calls(page, "document_open")).toEqual([
    { cmd: "document_open", args: { id: "doc1" } },
  ]);
  expect(await calls(page, "document_save")).toEqual([]);

  await box.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" And a second.");
  await expect(page.getByRole("status")).toHaveText(/Edited|Saving…|Saved/);

  await expect
    .poll(async () => (await calls(page, "document_save")).length, { timeout: 5000 })
    .toBe(1);
  const [save] = await calls(page, "document_save");
  expect(save?.args).toEqual({
    id: "doc1",
    baseHash: "h0",
    text: "The first sentence. And a second.",
  });
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator("footer.status")).toContainText("words");
});

test("selecting a Folder shows its empty state and closes the Document", async ({ page }) => {
  await mockEditor(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Opening", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Document text" })).toBeVisible();
  await page.getByRole("treeitem", { name: "Part One", exact: true }).click();
  await expect(page.getByText("This is a Folder.", { exact: false })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("");
  await expect.poll(async () => (await calls(page, "document_close")).length).toBeGreaterThan(0);
});
