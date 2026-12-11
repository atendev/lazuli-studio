import { expect, type Page, test } from "@playwright/test";
import {
  type ImageState,
  imageStates,
  type LinkMark,
  linkMarks,
  statusMessage,
} from "../smoke/formsPage";
import { MOCK_BUNDLE } from "./global-setup";

// Proves the page-side helpers and selectors of the built-app spec (smoke/forms.spec.ts) against the
// mocked UI, because the smoke suite itself only runs on CI's Linux job.

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const view = {
  path: "/tmp/lazuli e2e/Forms Spaced Out",
  name: "Forms Spaced Out",
  format: 1,
  labels: [],
  statuses: [],
  tree: {
    manuscript: [
      { id: "opening", name: "Opening.md", children: null },
      { id: "closing", name: "Closing Chapter.md", children: null },
      { id: "chapter", name: "Chapter One.md", children: null },
    ],
    research: [
      {
        id: "pics",
        name: "Pictures",
        children: [
          { id: "plain", name: "plain.png", children: null },
          { id: "up", name: "up.png", children: null },
        ],
      },
      {
        id: "maps",
        name: "Maps",
        children: [{ id: "map", name: "harbour map.png", children: null }],
      },
    ],
    trash: [],
    missing: [],
  },
  restore: { expanded: [] },
};

const TEXTS: Record<string, string> = {
  opening:
    "Go on to [[Closing Chapter]] or to [[Nowhere Ever]].\n\n" +
    "![plain](Research/Pictures/plain.png)\n\n" +
    "![up](../Research/Pictures/up.png)\n",
  closing: "The end of the harbour road",
  chapter: "![[harbour map.png]]\n\n![by path](Research/Maps/harbour%20map.png)\n",
};

async function mockProject(page: Page, serveImages = true) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript(
    ([project, texts]: [Record<string, unknown>, Record<string, string>]) => {
      const w = window as unknown as {
        __lazuliMockIPC: (cb: (cmd: string, args: Record<string, unknown>) => unknown) => void;
      };
      const fixed: Record<string, unknown> = {
        window_project: project,
        launch_report: [],
        recent_projects: [],
        prefs_get: { theme: "system", zoom: null },
        restore_state_set: null,
      };
      w.__lazuliMockIPC((cmd, args) => {
        if (cmd === "document_open") return { text: texts[String(args.id)] ?? "", hash: "h0" };
        if (cmd === "document_save") return { result: "Saved", hash: "h1" };
        if (cmd === "document_close") return null;
        return fixed[cmd];
      });
    },
    [view, TEXTS] as [Record<string, unknown>, Record<string, string>],
  );
  // The shell injects convertFileSrc into the real webview; the mock has none. This is the Windows
  // form of its address, which a route can serve (Linux uses asset://localhost, the same path).
  await page.addInitScript(() => {
    const internals = (window as unknown as { __TAURI_INTERNALS__: Record<string, unknown> })
      .__TAURI_INTERNALS__;
    internals.convertFileSrc = (file: string, protocol = "asset") =>
      `http://${protocol}.localhost/${encodeURIComponent(file)}`;
  });
  // The asset protocol is the webview's own, so the mock serves the same address with a real PNG.
  await page.route(/asset\.localhost|^asset:/, (route) =>
    serveImages
      ? route.fulfill({ status: 200, contentType: "image/png", body: PNG })
      : route.fulfill({ status: 404, body: "not found" }),
  );
}

test("the smoke spec's helpers read the links, the status note and the loaded images", async ({
  page,
}) => {
  await mockProject(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Opening", exact: true }).click();

  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("Nowhere Ever");

  await expect.poll(() => page.evaluate(linkMarks)).toHaveLength(2);
  const marks: LinkMark[] = await page.evaluate(linkMarks);
  expect(marks.map((m) => [m.text, m.missing])).toEqual([
    ["Closing Chapter", false],
    ["Nowhere Ever", true],
  ]);

  await expect
    .poll(async () => (await page.evaluate(imageStates)).filter((i) => i.loaded).length)
    .toBe(2);
  const images: ImageState[] = await page.evaluate(imageStates);
  expect(images.every((i) => !i.broken)).toBe(true);

  await page
    .locator(
      '//*[@aria-label="Document text"]//*[contains(@class,"lp-wiki")][normalize-space()="Nowhere Ever"]',
    )
    .click();
  await expect.poll(() => page.evaluate(statusMessage)).toBe("No Document named Nowhere Ever");

  await page
    .locator(
      '//*[@aria-label="Document text"]//*[contains(@class,"lp-wiki")][normalize-space()="Closing Chapter"]',
    )
    .click();
  await expect(box).toHaveText("The end of the harbour road");
});

test("an image the asset protocol refuses reads as not loaded", async ({ page }) => {
  await mockProject(page, false);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Opening", exact: true }).click();
  await expect.poll(async () => (await page.evaluate(imageStates)).length).toBe(2);
  await expect
    .poll(async () => (await page.evaluate(imageStates)).filter((i) => i.broken).length)
    .toBe(2);
  const images: ImageState[] = await page.evaluate(imageStates);
  expect(images.every((i) => !i.loaded)).toBe(true);
});

test("a Project in a folder with spaces loads its images, by embed and by a path with %20", async ({
  page,
}) => {
  await mockProject(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Chapter One", exact: true }).click();
  await expect
    .poll(async () => (await page.evaluate(imageStates)).filter((i) => i.loaded).length)
    .toBe(2);
  for (const image of await page.evaluate(imageStates)) {
    expect(image.src).toContain("Forms%20Spaced%20Out");
    expect(image.src.endsWith("harbour%20map.png")).toBe(true);
  }
});
