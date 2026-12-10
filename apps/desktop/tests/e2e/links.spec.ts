import { expect, type Page, test } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

type Call = { cmd: string; args: Record<string, unknown> };

const view = {
  path: "/tmp/lazuli-e2e/My Novel",
  name: "My Novel",
  format: 1,
  labels: [],
  statuses: [],
  tree: {
    manuscript: [
      {
        id: "part",
        name: "Part One",
        children: [
          { id: "doc1", name: "Opening.md", children: null },
          { id: "doc2", name: "Closing.md", children: null },
        ],
      },
    ],
    research: [],
    trash: [],
    missing: [],
  },
  restore: { expanded: ["part"] },
};

const TEXTS: Record<string, string> = {
  doc1: "See [[Closing]] and [[Gone]] now.",
  doc2: "The end.",
};

async function mockProject(page: Page) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript(
    ([project, texts]: [Record<string, unknown>, Record<string, string>]) => {
      const w = window as unknown as {
        __lazuliMockIPC: (cb: (cmd: string, args: Record<string, unknown>) => unknown) => void;
        __calls: Call[];
      };
      w.__calls = [];
      const fixed: Record<string, unknown> = {
        window_project: project,
        launch_report: [],
        recent_projects: [],
        prefs_get: { theme: "system", zoom: null },
        restore_state_set: null,
      };
      w.__lazuliMockIPC((cmd, args) => {
        if (cmd === "document_open") {
          w.__calls.push({ cmd, args });
          return { text: texts[String(args.id)] ?? "", hash: "h0" };
        }
        if (cmd === "document_save") return { result: "Saved", hash: "h1" };
        if (cmd === "document_close") return null;
        return fixed[cmd];
      });
    },
    [view, TEXTS] as [Record<string, unknown>, Record<string, string>],
  );
}

const opens = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __calls: Call[] }).__calls
      .filter((c) => c.cmd === "document_open")
      .map((c) => c.args.id),
  );

test("a click on a Document link opens that Document, and a missing link says so", async ({
  page,
}) => {
  await mockProject(page);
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
