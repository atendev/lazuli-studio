import { expect, type Page, test } from "@playwright/test";
import { aProject, calls, mockDocuments } from "./mock";

const project = aProject([
  { id: "doc1", name: "Opening" },
  { id: "doc2", name: "Closing" },
]);

const TEXTS: Record<string, string> = {
  doc1: "See [[Closing]] and [[Gone]] now.",
  doc2: "The end.",
};

const opens = async (page: Page) => (await calls(page, "document_open")).map((c) => c.args.id);

test("a click on a Document link opens that Document, and a missing link says so", async ({
  page,
}) => {
  await mockDocuments(page, TEXTS, project);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Opening", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("See [[Closing]] and [[Gone]] now.");
  await expect(box.locator(".lp-missing")).toHaveText("Gone");

  await box.locator(".lp-wiki", { hasText: "Gone" }).click();
  await expect(page.getByRole("status")).toHaveText("No Document named Gone");
  expect(await opens(page)).toEqual(["doc1"]);

  await box.locator(".lp-wiki", { hasText: "Closing" }).click();
  await expect(box).toContainText("The end.");
  expect(await opens(page)).toEqual(["doc1", "doc2"]);
});
