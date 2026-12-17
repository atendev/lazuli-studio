import { EditorView } from "@codemirror/view";
import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import type { BinderDto, NodeDto } from "./bindings";
import { HINT_MS } from "./focusMode";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});

import { ProjectWindow } from "./ProjectWindow";

const MOD = /Mac/i.test(navigator.platform) ? "Meta" : "Control";
const A: NodeDto = { id: "a", name: "A.md" };
const tree: BinderDto = { manuscript: [A], research: [], trash: [], missing: [] };
const view = () => ({ ...fake.aProject(), tree, restore: null });

const editor = () => page.getByRole("textbox", { name: "Document text" });
const hint = () => page.getByText("Esc to leave focus mode");
const words = (n: number) => page.getByText(`${n} words`, { exact: true });
const binder = () => page.getByRole("complementary", { name: "Binder" });
const crumb = () => page.getByRole("navigation", { name: "Path" });
const find = () => page.getByRole("search");
const cmView = () => EditorView.findFromDOM(document.querySelector(".cm-editor") as HTMLElement);

let text = "one two three";

beforeEach(() => {
  fake.resetFakes();
  text = "one two three";
  fake.commands.documentOpen.mockImplementation(async () => ({ text, hash: "h0" }));
  fake.commands.documentSave.mockResolvedValue({ result: "Saved", hash: "h1" });
});

async function open() {
  const screen = await render(
    <div style={{ height: 400 }}>
      <ProjectWindow view={view()} binderHidden={false} />
    </div>,
  );
  await page.getByRole("treeitem", { name: "A", exact: true }).click();
  await expect.element(editor()).toBeVisible();
  await userEvent.click(editor());
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}`);
  return screen;
}

async function enter() {
  await fake.emit("menu-chosen", { action: "focus_mode" });
  await expect.element(hint()).toBeVisible();
}

test("View > Focus mode goes full screen and shows only the text, the hint and the count", async () => {
  await open();
  await expect.element(binder()).toBeVisible();
  await expect.element(crumb()).toBeVisible();
  await enter();
  expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(true);
  await expect.element(editor()).toBeVisible();
  await expect.element(words(3)).toBeVisible();
  expect(binder().query()).toBeNull();
  expect(crumb().query()).toBeNull();
  expect(page.getByText("Saved", { exact: true }).query()).toBeNull();
  expect(document.querySelector(".status")).toBeNull();
});

test("Esc leaves focus mode and restores the window", async () => {
  await open();
  await enter();
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(false));
  await expect.element(binder()).toBeVisible();
  await expect.element(crumb()).toBeVisible();
  expect(hint().query()).toBeNull();
  expect(fake.commands.focusModeSet).toHaveBeenCalledTimes(2);
});

test("leaving puts the focus back in the editor, even when it was elsewhere", async () => {
  await open();
  await enter();
  (document.activeElement as HTMLElement | null)?.blur();
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(false));
  await expect.element(binder()).toBeVisible();
  await vi.waitFor(() => expect(editor().element().contains(document.activeElement)).toBe(true));
});

test("the menu action also leaves, and Esc outside focus mode does nothing", async () => {
  await open();
  await userEvent.keyboard("{Escape}");
  expect(fake.commands.focusModeSet).not.toHaveBeenCalled();
  await enter();
  await fake.emit("menu-chosen", { action: "focus_mode" });
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(false));
  await expect.element(binder()).toBeVisible();
});

test("the hint shows on entry and fades after the set time, and shows again on the next entry", async () => {
  await open();
  await enter();
  const el = () => document.querySelector(".focus-hint") as HTMLElement;
  expect(el().dataset.faded).toBeUndefined();
  await vi.waitFor(() => expect(el().dataset.faded).toBe("true"), { timeout: HINT_MS + 2000 });
  await vi.waitFor(() => expect(Number(getComputedStyle(el()).opacity)).toBe(0));
  await userEvent.keyboard("{Escape}");
  await expect.element(binder()).toBeVisible();
  await enter();
  expect(el().dataset.faded).toBeUndefined();
});

test("the footer count updates live and the text still saves", async () => {
  await open();
  await enter();
  await userEvent.keyboard(" four five");
  await expect.element(words(5)).toBeVisible();
  await vi.waitFor(
    () =>
      expect(fake.commands.documentSave).toHaveBeenCalledWith("a", "h0", "one two three four five"),
    { timeout: 3000 },
  );
});

test("Esc closes the find card first and the next Esc leaves", async () => {
  await open();
  await enter();
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await expect.element(find()).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(find().query()).toBeNull());
  expect(fake.commands.focusModeSet).toHaveBeenCalledTimes(1);
  await expect.element(hint()).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(false));
});

test("Esc inside a dialog closes the dialog and stays in focus mode", async () => {
  fake.commands.documentSave.mockRejectedValue({ kind: "Io" });
  await open();
  await enter();
  await userEvent.keyboard("!");
  await userEvent.keyboard(`{${MOD}>}s{/${MOD}}`);
  await expect.element(page.getByRole("dialog", { name: "Save failed" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(page.getByRole("dialog").query()).toBeNull());
  expect(fake.commands.focusModeSet).toHaveBeenCalledTimes(1);
  await expect.element(hint()).toBeVisible();
});

test("entering and leaving keep the editor, the cursor, the scroll position and the undo history", async () => {
  // Scroll near the top: every line above the view is measured, so a line maps to the same offset after a layout change. Far down, WebKit swaps estimated heights for measured ones and the offset moves.
  text = Array.from({ length: 2000 }, (_, i) => `line ${i} of the chapter`).join("\n");
  await open();
  await userEvent.keyboard("!");
  const node = document.querySelector(".cm-editor");
  const scroller = document.querySelector<HTMLElement>(".cm-scroller") as HTMLElement;
  scroller.scrollTop = 300;
  // Let the editor measure its lines; WebKit settles the height after the first frames and may move the offset.
  for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(() => done(null)));
  expect(scroller.scrollTop).toBeGreaterThan(0);
  // The pixel offset moves when CodeMirror re-measures after the layout changes, so compare the line at the top.
  const topLine = () => {
    const view = cmView();
    return view
      ? view.state.doc.lineAt(view.lineBlockAtHeight(scroller.scrollTop).from).number
      : -1;
  };
  const top = topLine();
  // WebKit swaps estimated line heights for measured ones after the layout changes, so the top line may drift a few lines.
  const slack =
    /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent) ? 5 : 2;
  const head = cmView()?.state.selection.main.head;

  await enter();
  expect(document.querySelector(".cm-editor")).toBe(node);
  expect(cmView()?.state.selection.main.head).toBe(head);
  expect(Math.abs(topLine() - top)).toBeLessThanOrEqual(slack);
  await userEvent.keyboard("{Escape}");
  await expect.element(binder()).toBeVisible();
  expect(document.querySelector(".cm-editor")).toBe(node);
  expect(cmView()?.state.selection.main.head).toBe(head);
  expect(Math.abs(topLine() - top)).toBeLessThanOrEqual(slack);

  await userEvent.click(editor());
  await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
  expect(cmView()?.state.doc.toString()).toBe(text);
});

test("a window that cannot go full screen stays as it was and reports the failure", async () => {
  fake.commands.focusModeSet.mockRejectedValue({ kind: "Io" });
  const onFailure = vi.fn();
  await render(<ProjectWindow view={view()} binderHidden={false} onFailure={onFailure} />);
  await fake.emit("menu-chosen", { action: "focus_mode" });
  await vi.waitFor(() => expect(onFailure).toHaveBeenCalledWith({ kind: "Io" }));
  await expect.element(binder()).toBeVisible();
  expect(hint().query()).toBeNull();
});

test("closing the Project while in focus mode leaves full screen", async () => {
  const screen = await open();
  await enter();
  await screen.unmount();
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(false));
});

test("closing the Project while the window is still going full screen leaves it again", async () => {
  let release: () => void = () => {};
  fake.commands.focusModeSet.mockImplementationOnce(
    () =>
      new Promise<null>((done) => {
        release = () => done(null);
      }),
  );
  const screen = await open();
  await fake.emit("menu-chosen", { action: "focus_mode" });
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenCalledWith(true));
  await screen.unmount();
  release();
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(false));
});
