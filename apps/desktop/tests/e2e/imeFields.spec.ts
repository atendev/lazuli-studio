import { expect, type Locator, type Page, test } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

const WORD = "日本語";

async function mock(page: Page, project: unknown) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript((windowProject: unknown) => {
    const w = window as unknown as {
      __lazuliMockIPC: (cb: (cmd: string) => unknown) => void;
    };
    const fixed: Record<string, unknown> = {
      window_project: windowProject,
      launch_report: [],
      recent_projects: [],
      prefs_get: { theme: "system", zoom: null },
      restore_state_set: null,
      document_open: { text: "One line.", hash: "h0" },
      "plugin:path|resolve_directory": "/tmp/lazuli-e2e",
    };
    w.__lazuliMockIPC((cmd) => fixed[cmd]);
  }, project);
}

/** A commit, then what Mozc's Ctrl+Backspace sends: Control down and the same word composed again. */
const commitThenUndo = (field: Locator) =>
  field.evaluate((input: HTMLInputElement, word) => {
    const send = (type: string, data: string) =>
      input.dispatchEvent(new CompositionEvent(type, { bubbles: true, data }));
    const compose = () => {
      send("compositionstart", "");
      send("compositionupdate", word);
      input.setRangeText(word, input.selectionStart ?? 0, input.selectionEnd ?? 0, "end");
      input.dispatchEvent(new InputEvent("input", { bubbles: true, data: word }));
    };
    compose();
    send("compositionend", word);
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Control", bubbles: true }));
    compose();
  }, WORD);

test("the New project name shows a reopened Mozc word once", async ({ page }) => {
  await mock(page, null);
  await page.goto("/");
  await page.getByRole("button", { name: "New project…" }).click();
  const field = page.getByRole("textbox", { name: "Name", exact: true });
  await commitThenUndo(field);
  await expect(field).toHaveValue(WORD);
  await expect(page.getByText(`/tmp/lazuli-e2e/${WORD}`)).toBeVisible();
});

test("the rename, Find and Replace with fields show a reopened Mozc word once", async ({
  page,
}) => {
  await mock(page, {
    path: "/tmp/lazuli-e2e/My Novel",
    name: "My Novel",
    format: 1,
    labels: [],
    statuses: [],
    tree: {
      manuscript: [{ id: "doc1", name: "Opening.md", children: null }],
      research: [],
      trash: [],
      missing: [],
    },
    restore: { expanded: [] },
  });
  await page.goto("/");
  const item = page.getByRole("treeitem", { name: "Opening", exact: true });
  await item.dblclick();
  const rename = page.getByRole("textbox", { name: "Name", exact: true });
  await rename.fill("");
  await commitThenUndo(rename);
  await expect(rename).toHaveValue(WORD);
  await rename.press("Escape");

  await item.click();
  const editor = page.getByRole("textbox", { name: "Document text" });
  await expect(editor).toContainText("One line.");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+h");
  for (const name of ["Find", "Replace with"]) {
    const field = page.getByRole("textbox", { name, exact: true });
    await field.focus();
    await commitThenUndo(field);
    await expect(field).toHaveValue(WORD);
  }
});
