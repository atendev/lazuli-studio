import { expect, test } from "@playwright/test";
import { mockTauri } from "./mock";

test("the app shows the version from a mocked IPC", async ({ page }) => {
  await mockTauri(page, { app_version: "9.9.9" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Lazuli" })).toBeVisible();
  await expect(page.getByTestId("version")).toHaveText("Version 9.9.9");
});
