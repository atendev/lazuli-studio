import { expect, test } from "@playwright/test";
import { mockTauri } from "./mock";

test.beforeEach(async ({ page }) => {
  await mockTauri(page, {});
});

test("the start window has its own bar above the page", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Minimise", "Maximise", "Close"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
  const bar = await page.locator(".titlebar").boundingBox();
  expect(bar).toMatchObject({ y: 0, height: 38 });
});

test("at 480x320 the bar fits and nothing scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 320 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Close", exact: true })).toBeInViewport({
    ratio: 1,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(480);
});

for (const [route, title] of [
  ["about", "About Lazuli"],
  ["shortcuts", "Keyboard Shortcuts"],
] as const) {
  test(`${title} has a bar with only close`, async ({ page }) => {
    await page.goto(`/#/${route}`);
    await expect(page.locator(".tb-name")).toHaveText(title);
    await expect(page.locator(".tb-controls button")).toHaveCount(1);
  });
}
