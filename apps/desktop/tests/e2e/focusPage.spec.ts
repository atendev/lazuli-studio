import { expect, type Page, test } from "@playwright/test";
import {
  caretOffset,
  editorFocused,
  type FocusLayout,
  type FooterLook,
  focusLayout,
  focusWords,
  footerLook,
  windowLabel,
} from "../smoke/focusPage";
import { invokeCommand, parseOutcome } from "../smoke/startwindowPage";
import { emit, mockTauri } from "./mock";

// Proves the page-side helpers and selectors of the built-app spec (smoke/focus.spec.ts) against the
// mocked UI, because the smoke suite itself only runs on CI's Linux job.

const view = {
  path: "/tmp/lazuli-e2e/Focus Check",
  name: "Focus Check",
  format: 1,
  labels: [],
  statuses: [],
  tree: {
    manuscript: [{ id: "doc1", name: "Writing.md", children: null }],
    research: [],
    trash: [],
    missing: [],
  },
  restore: null,
};

const TEXT = "The quiet lake held the café lights until morning";

async function mockCore(page: Page) {
  await mockTauri(page, {
    window_project: view,
    restore_state_set: null,
    document_open: { text: TEXT, hash: "h0" },
    document_save: { result: "Saved", hash: "h1" },
    document_close: null,
  });
  // Stands in for the shell's window state: focus_mode_set writes it, is_fullscreen reads it.
  await page.addInitScript(() => {
    let fullscreen = false;
    window.__handlers = {
      ...window.__handlers,
      focus_mode_set: (args) => {
        fullscreen = args.on === true;
        return null;
      },
      "plugin:window|is_fullscreen": () => fullscreen,
    };
  });
}

test("the smoke spec's helpers read the layout, the footer, the caret and the window state", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockCore(page);
  await page.goto("/");
  await page.getByRole("treeitem", { name: "Writing", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Document text" });
  await expect(box).toContainText("The quiet lake");
  await expect.poll(() => page.evaluate(editorFocused)).toBe(true);

  expect(await page.evaluate(windowLabel)).toBe("main");
  const normal: FocusLayout = await page.evaluate(focusLayout);
  expect(normal).toMatchObject({
    focus: null,
    binder: true,
    breadcrumb: true,
    statusBar: true,
    focusFooter: false,
    editorShown: true,
    dialogs: 0,
    words: "9 words",
  });

  await box.click();
  await page.keyboard.press("Control+End");
  const caret = await page.evaluate(caretOffset);
  expect(caret).toBe(TEXT.length);

  await emit(page, "menu-chosen", { action: "focus_mode" });
  await expect.poll(async () => (await page.evaluate(focusLayout)).focusFooter).toBe(true);
  const focused: FocusLayout = await page.evaluate(focusLayout);
  expect(focused).toMatchObject({
    focus: "on",
    binder: false,
    breadcrumb: false,
    statusBar: false,
    focusFooter: true,
    hint: "Esc to leave focus mode",
    editorShown: true,
    dialogs: 0,
    words: "9 words",
  });
  expect(await page.evaluate(focusWords)).toBe("9 words");
  expect(await page.evaluate(caretOffset)).toBe(caret);
  const look: FooterLook = await page.evaluate(footerLook);
  expect(look.footer).toBe(look.page);
  expect(look.hint).not.toBe(look.page);
  expect(look.words).toBe(look.hint);

  await expect
    .poll(() => page.evaluate(focusLayout).then((l) => l.hintOpacity), {
      timeout: 6000,
    })
    .toBe(0);

  await page.keyboard.press("Escape");
  await expect.poll(async () => (await page.evaluate(focusLayout)).binder).toBe(true);
  expect(await page.evaluate(focusLayout)).toMatchObject({
    focus: null,
    breadcrumb: true,
    statusBar: true,
    focusFooter: false,
  });
  expect(await page.evaluate(caretOffset)).toBe(caret);
});

test("the smoke spec's command call reads the window's full screen state", async ({ page }) => {
  await mockCore(page);
  await page.goto("/");
  const call = (cmd: string, args: Record<string, unknown>) =>
    page.evaluate(
      ([source, name, data]) =>
        new Promise<string>((done) => {
          const run = new Function(`return (${source})`)() as (
            c: string,
            a: Record<string, unknown>,
            d: (o: string) => void,
          ) => void;
          run(name as string, data as Record<string, unknown>, done);
        }),
      [invokeCommand.toString(), cmd, args] as const,
    );
  const read = async (cmd: string, args: Record<string, unknown>) =>
    parseOutcome(await call(cmd, args));
  expect((await read("plugin:window|is_fullscreen", { label: "main" })).value).toBe(false);
  expect((await read("focus_mode_set", { on: true })).ok).toBe(true);
  expect((await read("plugin:window|is_fullscreen", { label: "main" })).value).toBe(true);
  expect((await read("focus_mode_set", { on: false })).ok).toBe(true);
  expect((await read("plugin:window|is_fullscreen", { label: "main" })).value).toBe(false);
});
