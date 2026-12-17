import { expect, test } from "@playwright/test";
import { calls, mockDocuments } from "./mock";

test("shortcuts alone write a heading, bold text and a bullet list, and the saved file matches", async ({
  page,
}) => {
  await mockDocuments(page, { doc1: "" });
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
  await mockDocuments(page, { doc1: "" });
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
