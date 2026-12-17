import { expect, test } from "@playwright/test";
import { calls, mockDocuments } from "./mock";

test("open a Document, type, and see the save sent, the status bar and the breadcrumb", async ({
  page,
}) => {
  await mockDocuments(page, { doc1: "The first sentence." });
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
  await mockDocuments(page, { doc1: "The first sentence." });
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Opening", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Document text" })).toBeVisible();
  await page.getByRole("treeitem", { name: "Part One", exact: true }).click();
  await expect(page.getByText("This is a Folder.", { exact: false })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("");
  await expect.poll(async () => (await calls(page, "document_close")).length).toBeGreaterThan(0);
});
