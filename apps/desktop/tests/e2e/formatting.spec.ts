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

/** A core stand-in that serves one empty Document, `Opening`, and records every document command. */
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
        return { text: "", hash: "h0" };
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

test("shortcuts alone write a heading, bold text and a bullet list, and the saved file matches", async ({
  page,
}) => {
  await mockEditor(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Opening", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(page.getByRole("status")).toHaveText("Saved");
  await box.click();

  await page.keyboard.press("ControlOrMeta+Alt+1");
  await page.keyboard.type("A fine morning");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");

  await page.keyboard.type("The sea was ");
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type("calm");
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type(" today.");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");

  await page.keyboard.press("ControlOrMeta+Shift+8");
  await page.keyboard.type("apples");
  await page.keyboard.press("Enter");
  await page.keyboard.type("pears");

  const expected = "# A fine morning\n\nThe sea was **calm** today.\n\n- apples\n- pears";
  await expect
    .poll(
      async () => {
        const all = await calls(page, "document_save");
        return (all.at(-1)?.args as { text?: string } | undefined)?.text;
      },
      { timeout: 8000 },
    )
    .toBe(expected);
  await expect(page.getByRole("status")).toHaveText("Saved");
});

test("Enter continues a numbered list, Tab indents an item, and a second Enter ends the list", async ({
  page,
}) => {
  await mockEditor(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Opening", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(page.getByRole("status")).toHaveText("Saved");
  await box.click();

  await page.keyboard.press("ControlOrMeta+Shift+7");
  await page.keyboard.type("one");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.type("inner");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("after");

  await expect
    .poll(
      async () => {
        const all = await calls(page, "document_save");
        return (all.at(-1)?.args as { text?: string } | undefined)?.text;
      },
      { timeout: 8000 },
    )
    .toBe("1. one\n\t2. inner\nafter");
});
