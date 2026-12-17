import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import { EmptyState } from "./EditorPane";

test("the not-text hint says why in plain words and what to do", async () => {
  await render(<EmptyState kind="not-text" name="scan.bin" />);
  await expect.element(page.getByText("scan.bin can’t be opened")).toBeVisible();
  await expect.element(page.getByText(/either not plain text or too big/)).toBeVisible();
  await expect.element(page.getByText(/open it in another app/)).toBeVisible();
  const hint = document.querySelector("[data-empty='not-text'] .empty-hint")?.textContent ?? "";
  expect(hint).not.toMatch(/UTF-8|MB/);
});
