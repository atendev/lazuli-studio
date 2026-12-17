import { expect, test } from "@playwright/test";
import { calls, mockDocuments } from "./mock";

const ORIGINAL = "The lantern swung. A lantern glowed.\nAnother lantern.";
const REPLACED = "The beacon swung. A beacon glowed.\nAnother beacon.";

test("find a word, replace all, the save holds the replaced text, and one undo restores the original", async ({
  page,
}) => {
  await mockDocuments(page, { doc1: "The lantern swung. A lantern glowed.\nAnother lantern." });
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
