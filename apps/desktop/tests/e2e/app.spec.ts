import { expect, type Page, test } from "@playwright/test";
import { dialogFacts } from "../smoke/startwindowPage";
import { mockTauri } from "./mock";

const project = (name: string) => ({
  path: `/tmp/lazuli-e2e/${name}`,
  name,
  format: 1,
  labels: [],
  statuses: [],
  tree: { manuscript: [], research: [], trash: [], missing: [] },
  restore: null,
});

const start = {
  window_project: null,
  launch_report: [],
  recent_projects: [],
  prefs_get: { theme: "system", zoom: null },
};

const background = (page: Page) =>
  page.evaluate(
    () => getComputedStyle(document.querySelector(".frame") ?? document.body).backgroundColor,
  );

test("the start screen offers New project and Open project, with recent Projects", async ({
  page,
}) => {
  await mockTauri(page, { ...start, recent_projects: ["/home/a/Writing/My Novel"] });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Lazuli", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "New project…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open project…" })).toBeVisible();
  await expect(page.getByRole("button", { name: /My Novel/ })).toBeVisible();
  await expect(page).toHaveTitle("Lazuli");
});

test("start screen to New project to the empty app window shell", async ({ page }) => {
  await mockTauri(page, {
    ...start,
    "plugin:path|resolve_directory": "/tmp/lazuli-e2e",
    "plugin:dialog|open": "/tmp/lazuli-e2e/elsewhere",
    project_create: { kind: "opened", view: project("My Novel") },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "New project…" }).click();
  await expect(page.getByRole("dialog", { name: "New project" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create" })).toBeDisabled();
  const location = page.getByRole("textbox", { name: "Location" });
  await expect(location).toHaveValue("/tmp/lazuli-e2e");
  await page.getByRole("button", { name: "Choose…" }).click();
  await expect(location).toHaveValue("/tmp/lazuli-e2e/elsewhere");

  await page.getByRole("textbox", { name: "Name" }).fill("Part 1: Draft");
  await expect(page.getByRole("alert")).toContainText("can't contain :");
  await expect(page.getByRole("button", { name: "Create" })).toBeDisabled();

  await page.getByRole("textbox", { name: "Name" }).fill("My Novel");
  await page.getByRole("button", { name: "Create" }).click();

  await expect(page).toHaveTitle("My Novel");
  await expect(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await expect(page.getByText("No Document open")).toBeVisible();
  await expect(page.getByText("Pick a Document in the Binder")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the empty shell appears in both themes", async ({ page }) => {
  await mockTauri(page, { ...start, window_project: project("My Novel") });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  const light = await background(page);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await expect.poll(() => background(page)).not.toBe(light);
});

test("a saved Light or Dark theme overrides the OS setting", async ({ page }) => {
  await mockTauri(page, {
    ...start,
    window_project: project("My Novel"),
    prefs_get: { theme: "light", zoom: null },
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const forced = await background(page);

  await page.emulateMedia({ colorScheme: "light" });
  expect(await background(page)).toBe(forced);
});

test("with theme System the page follows prefers-color-scheme", async ({ page }) => {
  await mockTauri(page, { ...start, window_project: project("My Novel") });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
  const light = await background(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => background(page)).not.toBe(light);
});

test("a saved zoom survives a reload and changes only the editor text size", async ({ page }) => {
  await mockTauri(page, {
    ...start,
    window_project: project("My Novel"),
    prefs_get: { theme: "system", zoom: 1.5 },
  });
  await page.goto("/");
  const size = () =>
    page.evaluate(() => document.documentElement.style.getPropertyValue("--lz-ms-size"));
  await expect.poll(size).toBe("27px");
  await page.reload();
  await expect.poll(size).toBe("27px");
});

test("opening a plain folder shows the open failed dialog", async ({ page }) => {
  await mockTauri(page, {
    ...start,
    "plugin:dialog|open": "/tmp/lazuli-e2e/plain",
    project_open: { __reject: { kind: "NotAProject" } },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Open project…" }).click();
  const dialog = page.getByRole("dialog", { name: "This folder isn’t a Lazuli project" });
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(dialogFacts)).toMatchObject({
    path: "/tmp/lazuli-e2e/plain",
    buttons: ["Copy path", "Open another project…", "OK"],
  });
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New project…" })).toBeVisible();
});

test("a failed reopen from a second launch shows once and not again after a reload", async ({
  page,
}) => {
  await mockTauri(page, {
    ...start,
    launch_report: {
      __drain: [{ path: "/tmp/lazuli-e2e/Gone", error: { kind: "NotAProject" } }],
      __empty: [],
    },
  });
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "This folder isn’t a Lazuli project" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("/tmp/lazuli-e2e/Gone");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("button", { name: "New project…" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the /about route shows the About content", async ({ page }) => {
  await mockTauri(page, { ...start, app_version: "9.9.9" });
  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "Lazuli" })).toBeVisible();
  await expect(page.getByTestId("version")).toHaveText("Version 9.9.9");
  await expect(page.getByRole("button", { name: "New project…" })).toHaveCount(0);
});

test("the /shortcuts route lists the formatting shortcuts", async ({ page }) => {
  await mockTauri(page, start);
  await page.goto("/shortcuts");
  for (const name of ["Inline", "Blocks", "Lists"]) {
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }
  await expect(page.getByText("Bold italic", { exact: true })).toBeVisible();
  await expect(page.getByText("Heading 1 to 6", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "New project…" })).toHaveCount(0);
});
