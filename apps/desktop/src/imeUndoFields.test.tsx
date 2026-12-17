import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ close: vi.fn(), setTitle: vi.fn(() => Promise.resolve()) }),
}));
vi.mock("./native", () => ({
  chooseFolder: (title: string) => fake.chooseFolder(title),
  homeFolder: () => fake.homeFolder(),
}));

import { App } from "./App";

const WORD = "日本語";

function openProject() {
  fake.commands.documentOpen.mockResolvedValue({ text: "", hash: "h0" });
  fake.commands.windowProject.mockResolvedValue({
    ...fake.aProject(),
    tree: {
      manuscript: [{ id: "a", name: "A.md" }],
      research: [],
      trash: [],
      missing: [],
    },
  });
}

/** The text the input method puts in the field, as the browser does it: no `value` setter. */
function insert(field: HTMLInputElement, text: string) {
  const { selectionStart, selectionEnd } = field;
  field.setRangeText(text, selectionStart ?? 0, selectionEnd ?? 0, "end");
  field.dispatchEvent(new InputEvent("input", { bubbles: true, data: text }));
}

/** The page events of one composition around that insert. */
function compose(field: HTMLInputElement, text: string) {
  const send = (type: string, data: string) =>
    field.dispatchEvent(new CompositionEvent(type, { bubbles: true, data }));
  send("compositionstart", "");
  send("compositionupdate", text);
  insert(field, text);
}

const key = (field: HTMLElement, type: "keydown" | "keyup", name: string) =>
  field.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true }));

/** A commit, then Mozc's Ctrl+Backspace, which reopens the word; `control` false leaves Control up. */
function commitThenUndo(field: HTMLInputElement, control = true) {
  compose(field, WORD);
  field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: WORD }));
  if (control) key(field, "keydown", "Control");
  key(field, "keydown", "Unidentified");
  compose(field, WORD);
}

const textbox = async (name: string) => {
  const box = page.getByRole("textbox", { name, exact: true });
  await expect.element(box).toBeVisible();
  return box.element() as HTMLInputElement;
};

test("the New project name shows a reopened word once", async () => {
  fake.resetFakes();
  render(<App />);
  await page.getByRole("button", { name: "New project…" }).click();
  const field = await textbox("Name");
  commitThenUndo(field);
  expect(field.value).toBe(WORD);
  await expect.element(page.getByText(`/home/a/${WORD}`)).toBeVisible();
});

test("the Binder rename field shows a reopened word once", async () => {
  fake.resetFakes();
  openProject();
  render(<App />);
  await page.getByRole("treeitem", { name: "A" }).dblClick();
  const field = await textbox("Name");
  commitThenUndo(field);
  expect(field.value).toBe(WORD);
});

test.each(["Find", "Replace with"])("the %s field shows a reopened word once", async (name) => {
  fake.resetFakes();
  openProject();
  await page.viewport(900, 600);
  render(<App />);
  await page.getByRole("treeitem", { name: "A" }).click();
  await expect.poll(() => document.querySelector(".cm-content")).not.toBeNull();
  await page.getByRole("textbox").first().click();
  await userEvent.keyboard("{Control>}h{/Control}");
  const field = await textbox(name);
  field.focus();
  commitThenUndo(field);
  expect(field.value).toBe(WORD);
});

test("a field keeps both copies when Control was not held", async () => {
  fake.resetFakes();
  render(<App />);
  await page.getByRole("button", { name: "New project…" }).click();
  const field = await textbox("Name");
  commitThenUndo(field, false);
  expect(field.value).toBe(WORD + WORD);
});

test("a field keeps one copy where the webview already deleted the committed word", async () => {
  fake.resetFakes();
  render(<App />);
  await page.getByRole("button", { name: "New project…" }).click();
  const field = await textbox("Name");
  compose(field, WORD + WORD);
  field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: WORD }));
  key(field, "keydown", "Control");
  key(field, "keydown", "Unidentified");
  field.setRangeText("", 3, 6, "end");
  compose(field, WORD);
  expect(field.value).toBe(WORD + WORD);
});
