import { expect, type Page, test } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

type Call = { cmd: string; args: Record<string, unknown> };
type Answers = Record<string, unknown>;

const doc = (id: string, name: string) => ({ id, name, children: null });

const view = (name: string, trash: unknown[] = []) => ({
  path: `/tmp/lazuli-e2e/${name}`,
  name,
  format: 1,
  labels: [],
  statuses: [],
  tree: {
    manuscript: [doc("a", "Chapter 1.md"), doc("b", "Chapter 2.md")],
    research: [],
    trash,
    missing: [],
  },
  restore: null,
});

/**
 * A core stand-in with events switched on. `answers` is the fixed reply per command; Documents come
 * from `texts` by id, and every command the page sends is recorded in `window.__calls`.
 */
async function mockCore(page: Page, answers: Answers, texts: Record<string, string> = {}) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript(
    ([fixed, bodies]: [Answers, Record<string, string>]) => {
      const w = window as unknown as {
        __lazuliMockIPC: (
          cb: (cmd: string, args: Record<string, unknown>) => unknown,
          o: object,
        ) => void;
        __lazuliEmit: (event: string, payload: unknown) => Promise<void>;
        __calls: Call[];
      };
      w.__calls = [];
      let saves = 0;
      w.__lazuliMockIPC(
        (cmd, args) => {
          w.__calls.push({ cmd, args });
          if (cmd === "document_open") return { text: bodies[args.id as string] ?? "", hash: "h0" };
          if (cmd === "document_save") return { result: "Saved", hash: `h${++saves}` };
          if (cmd === "trash_empty") {
            const tree = (fixed.window_project as { tree: Record<string, unknown> }).tree;
            void w.__lazuliEmit("binder-changed", { tree: { ...tree, trash: [] } });
            return 1;
          }
          if (cmd === "trash_remove") {
            const tree = (
              fixed.window_project as {
                tree: { trash: { id: string }[] } & Record<string, unknown>;
              }
            ).tree;
            const trash = tree.trash.filter((item) => item.id !== args.id);
            void w.__lazuliEmit("binder-changed", { tree: { ...tree, trash } });
            return null;
          }
          const answer = fixed[cmd];
          if (answer && typeof answer === "object" && "__reject" in answer) {
            throw (answer as { __reject: unknown }).__reject;
          }
          return answer;
        },
        { shouldMockEvents: true },
      );
    },
    [answers, texts] as [Answers, Record<string, string>],
  );
}

const base: Answers = {
  window_project: null,
  launch_report: [],
  recent_projects: [],
  prefs_get: { theme: "system", zoom: null },
  restore_state_set: null,
  document_close: null,
};

const calls = (page: Page, cmd: string) =>
  page.evaluate(
    (name) => (window as unknown as { __calls: Call[] }).__calls.filter((c) => c.cmd === name),
    cmd,
  );

const emit = (page: Page, event: string, payload: unknown) =>
  page.evaluate(
    ([name, data]) =>
      (
        window as unknown as { __lazuliEmit: (e: string, p: unknown) => Promise<void> }
      ).__lazuliEmit(name as string, data),
    [event, payload],
  );

test("Open project picks a folder, opens the Project in this window and lists it as recent", async ({
  page,
}) => {
  await mockCore(page, {
    ...base,
    "plugin:dialog|open": "/tmp/lazuli-e2e/My Novel",
    project_open: { kind: "opened", view: view("My Novel") },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Open project…" }).click();

  await expect(page).toHaveTitle("My Novel");
  await expect(page.getByRole("tree", { name: "Binder" })).toBeVisible();
  await expect(page.getByRole("treeitem", { name: "Chapter 1", exact: true })).toBeVisible();
  const [open] = await calls(page, "project_open");
  expect(open?.args).toEqual({ path: "/tmp/lazuli-e2e/My Novel" });
  expect((await calls(page, "recent_projects")).length).toBeGreaterThan(1);
});

test("a recent Project opens from the start screen, and one already open keeps the start screen", async ({
  page,
}) => {
  await mockCore(page, {
    ...base,
    recent_projects: ["/tmp/lazuli-e2e/My Novel"],
    project_open: { kind: "alreadyOpen" },
  });
  await page.goto("/");
  await page.getByRole("button", { name: /My Novel/ }).click();
  await expect.poll(async () => (await calls(page, "project_open")).length).toBe(1);
  await expect(page.getByRole("button", { name: "Open project…" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Delete on a Trash row asks, then removes only that row", async ({ page }) => {
  await mockCore(
    page,
    {
      ...base,
      window_project: view("My Novel", [doc("t", "Old draft.md"), doc("u", "Other.md")]),
    },
    { t: "Cut scene." },
  );
  await page.goto("/");
  const tree = page.getByRole("tree", { name: "Binder" });
  const old = page.getByRole("treeitem", { name: "Old draft" });
  await old.click();
  await expect(page.getByRole("textbox", { name: "Document text" })).toContainText("Cut scene.");
  await expect(tree).toBeFocused();
  await page.keyboard.press("Delete");
  const dialog = page.getByRole("dialog", { name: "Remove this item?" });
  await expect(dialog).toContainText("Move “Old draft” from “My Novel” to your system trash");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect((await calls(page, "trash_remove")).length).toBe(0);
  await expect(tree).toBeFocused();
  await page.keyboard.press("Delete");
  await dialog.getByRole("button", { name: "Move to system trash" }).click();
  await expect.poll(async () => (await calls(page, "trash_remove")).length).toBe(1);
  expect((await calls(page, "trash_empty")).length).toBe(0);
  await expect(page.getByRole("treeitem", { name: "Old draft" })).toHaveCount(0);
  await expect(page.getByRole("treeitem", { name: "Other" })).toBeVisible();
  await expect(tree).toBeFocused();
});

test("Empty Trash asks in the in-app dialog and the Trash empties", async ({ page }) => {
  await mockCore(page, { ...base, window_project: view("My Novel", [doc("t", "Old draft.md")]) });
  await page.goto("/");
  const trash = page.getByRole("treeitem", { name: "Trash", exact: true });
  await expect(page.getByRole("treeitem", { name: "Old draft" })).toBeVisible();

  await trash.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Empty Trash…" }).click();
  const dialog = page.getByRole("dialog", { name: "Empty the Trash?" });
  await expect(dialog).toContainText("Move 1 item from “My Novel” to your system trash");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect((await calls(page, "trash_empty")).length).toBe(0);
  await expect(page.getByRole("treeitem", { name: "Old draft" })).toBeVisible();
  await trash.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Empty Trash…" }).click();
  await dialog.getByRole("button", { name: "Move 1 item to system trash" }).click();
  await expect.poll(async () => (await calls(page, "trash_empty")).length).toBe(1);
  await expect(page.getByRole("treeitem", { name: "Old draft" })).toHaveCount(0);
  await expect(page.getByRole("treeitem", { name: "Chapter 1", exact: true })).toBeVisible();
  await expect(page.getByRole("treeitem", { name: "Chapter 2", exact: true })).toBeVisible();
});

test("switching Documents saves the typed text first, then shows the other Document", async ({
  page,
}) => {
  await mockCore(
    page,
    { ...base, window_project: view("My Novel") },
    {
      a: "First chapter.",
      b: "Second chapter.",
    },
  );
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Chapter 1", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("First chapter.");
  await expect(page.getByRole("navigation", { name: "Path" })).toContainText("Chapter 1");

  await box.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" More.");
  await page.getByRole("treeitem", { name: "Chapter 2", exact: true }).click();

  await expect(box).toContainText("Second chapter.");
  await expect(box).not.toContainText("More.");
  await expect(page.getByRole("navigation", { name: "Path" })).toContainText("Chapter 2");
  const [save] = await calls(page, "document_save");
  expect(save?.args).toMatchObject({ id: "a", text: "First chapter. More." });

  const order = (await page.evaluate(() =>
    (window as unknown as { __calls: Call[] }).__calls
      .filter((c) => ["document_open", "document_save"].includes(c.cmd))
      .map((c) => `${c.cmd}:${c.args.id as string}`),
  )) as string[];
  expect(order).toEqual(["document_open:a", "document_save:a", "document_open:b"]);

  await page.getByRole("treeitem", { name: "Chapter 1", exact: true }).click();
  await expect(box).toContainText("First chapter.");
});

test("a theme and zoom chosen in the menu reach the open window without a reload", async ({
  page,
}) => {
  await mockCore(page, { ...base, window_project: view("My Novel") });
  await page.goto("/");
  await expect(page.getByRole("tree", { name: "Binder" })).toBeVisible();
  const size = () =>
    page.evaluate(() => document.documentElement.style.getPropertyValue("--lz-ms-size"));
  await expect.poll(size).toBe("18px");

  await emit(page, "prefs-changed", { theme: "dark", zoom: 1.5 });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(size).toBe("27px");

  await emit(page, "prefs-changed", { theme: "light", zoom: null });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(size).toBe("18px");

  await emit(page, "prefs-changed", { theme: "system", zoom: null });
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
});
