import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import type { NodeDto } from "./bindings";
import * as fake from "./test-support/fakeBindings";
import { chapter } from "./test-support/wordCount";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});

import { ProjectWindow } from "./ProjectWindow";

const MOD = /Mac/i.test(navigator.platform) ? "Meta" : "Control";

/** The core sends a Document's on-disk name, so a name with no extension gets `.md`. */
const doc = (id: string, name: string): NodeDto => ({
  id,
  name: name.includes(".") ? name : `${name}.md`,
});
const folder = (id: string, name: string, children: NodeDto[] = []): NodeDto => ({
  id,
  name,
  children,
});
const tree = fake.aTree;
const project = fake.aProjectWith;

const row = (name: string) => page.getByRole("treeitem", { name, exact: true });
const editor = () => page.getByRole("textbox", { name: "Document text" });
const status = () => page.getByRole("status");

beforeEach(() => {
  fake.resetFakes();
  fake.commands.documentOpen.mockImplementation(async (id: string) => ({
    text: `text of ${id}`,
    hash: `h-${id}`,
  }));
  fake.commands.documentSave.mockImplementation(async (id: string, _b: string, text: string) => ({
    result: "Saved",
    hash: `h-${id}-${text.length}`,
  }));
});

/** Opens Document `name`, types `!` at the end and returns once the edit is in the editor. */
async function openAndEdit(name: string) {
  await row(name).click();
  await expect.element(editor()).toBeVisible();
  await userEvent.click(editor());
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}`);
  await userEvent.keyboard("!");
  await expect.element(page.getByText("Edited")).toBeVisible();
}

/** A failing save opens the Save failed dialog, which covers the window. Shuts it so the test can use the Binder. */
async function dismissSaveFailed() {
  await expect.element(page.getByRole("dialog", { name: "Save failed" })).toBeVisible();
  await page.getByRole("button", { name: "Keep editing" }).click();
}

async function focusTree() {
  (page.getByRole("tree", { name: "Binder" }).element() as HTMLElement).focus();
}

test("trash, rename and move are cancelled when the open Document cannot be saved", async () => {
  const boom = { kind: "Io" };
  fake.commands.documentSave.mockRejectedValue(boom);
  const onFailure = vi.fn();
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A"), doc("b", "B")]))}
      binderHidden={false}
      onFailure={onFailure}
    />,
  );
  await openAndEdit("A");
  await dismissSaveFailed();

  await focusTree();
  await userEvent.keyboard("{Delete}");
  await vi.waitFor(() =>
    expect(onFailure).toHaveBeenCalledWith(boom, "Couldn’t move to the Trash"),
  );
  expect(fake.commands.itemTrash).not.toHaveBeenCalled();

  const before = onFailure.mock.calls.length;
  await row("A").dblClick();
  await page.getByRole("textbox", { name: "Name" }).fill("Z");
  await userEvent.keyboard("{Enter}");
  await vi.waitFor(() => expect(onFailure.mock.calls.length).toBeGreaterThan(before + 1));
  expect(fake.commands.itemRename).not.toHaveBeenCalled();

  await expect.element(editor()).toBeVisible();
  await expect.element(page.getByText("Not saved")).toBeVisible();
});

test("trash saves the open Document first and then moves it", async () => {
  const order: string[] = [];
  fake.commands.documentSave.mockImplementation(async (id: string) => {
    order.push("save");
    return { result: "Saved", hash: `h-${id}-x` };
  });
  fake.commands.itemTrash.mockImplementation(async () => {
    order.push("trash");
    return null;
  });
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await openAndEdit("A");
  await focusTree();
  await userEvent.keyboard("{Delete}");
  await vi.waitFor(() => expect(order).toEqual(["save", "trash"]));
  expect(fake.commands.documentSave).toHaveBeenCalledWith("a", "h-a", "text of a!");
});

test("switching Documents is refused while the save of the open one fails", async () => {
  fake.commands.documentSave.mockRejectedValue({ kind: "Io" });
  const onFailure = vi.fn();
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A"), doc("b", "B")]))}
      binderHidden={false}
      onFailure={onFailure}
    />,
  );
  await openAndEdit("A");
  await dismissSaveFailed();
  await row("B").click();
  await vi.waitFor(() => expect(onFailure).toHaveBeenCalled());
  expect(fake.commands.documentOpen).not.toHaveBeenCalledWith("b");
  await expect.element(row("A")).toHaveAttribute("aria-selected", "true");
});

test("the open Document's title is reported, with its unsaved state", async () => {
  const seen = vi.fn();
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "Chapter 1")]))}
      binderHidden={false}
      onOpenDoc={seen}
    />,
  );
  expect(seen).toHaveBeenLastCalledWith(null);
  await row("Chapter 1").click();
  await expect.element(editor()).toBeVisible();
  await vi.waitFor(() =>
    expect(seen).toHaveBeenLastCalledWith({ name: "Chapter 1", edited: false }),
  );
  await openAndEdit("Chapter 1");
  await vi.waitFor(() => expect(seen).toHaveBeenCalledWith({ name: "Chapter 1", edited: true }));
});

test("a Document the core cannot read as text is not reported as open", async () => {
  fake.commands.documentOpen.mockRejectedValue({ kind: "NotText" });
  const seen = vi.fn();
  await render(
    <ProjectWindow view={project(tree([doc("a", "Bin")]))} binderHidden={false} onOpenDoc={seen} />,
  );
  await row("Bin").click();
  await expect.element(page.getByText("Bin can’t be opened")).toBeVisible();
  expect(seen).toHaveBeenLastCalledWith(null);
});

test("nothing selected shows the empty state with a blank status bar", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await expect.element(page.getByText("No Document open")).toBeVisible();
  await expect
    .element(page.getByText("Pick a Document in the Binder to start writing."))
    .toBeVisible();
  expect(page.getByText(/words/).elements()).toHaveLength(0);
  expect(status().element().textContent).toBe("");
  expect(page.getByRole("navigation", { name: "Path" }).element().textContent).toBe("");
});

test("a Folder shows its own empty state, and a file Lazuli cannot show another", async () => {
  await render(
    <ProjectWindow
      view={project(tree([folder("f", "Part One", [doc("a", "A")])], [doc("i", "map.png")]))}
      binderHidden={false}
    />,
  );
  await row("Part One").click();
  await expect
    .element(page.getByRole("paragraph").filter({ hasText: "This is a Folder" }))
    .toBeVisible();
  await row("map.png").click();
  await expect.element(page.getByText(/can’t show this kind of file/)).toBeVisible();
  expect(page.getByText(/words/).elements()).toHaveLength(0);
  expect(fake.commands.documentOpen).not.toHaveBeenCalled();
});

test("a Document the core cannot read as text shows the NotText state and never an editor", async () => {
  fake.commands.documentOpen.mockRejectedValue({ kind: "NotText" });
  const onFailure = vi.fn();
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A")]))}
      binderHidden={false}
      onFailure={onFailure}
    />,
  );
  await row("A").click();
  await expect.element(page.getByText("A can’t be opened")).toBeVisible();
  expect(page.getByRole("textbox", { name: "Document text" }).elements()).toHaveLength(0);
  expect(onFailure).not.toHaveBeenCalled();
  expect(status().element().textContent).toBe("");
});

test("the breadcrumb shows the Binder path and the status bar the word placeholder and save state", async () => {
  await render(
    <ProjectWindow
      view={project(tree([folder("f", "Part One", [doc("a", "Opening")])]), {
        expanded: ["f"],
      })}
      binderHidden={false}
    />,
  );
  await row("Opening").click();
  await expect.element(editor()).toBeVisible();
  const crumb = page.getByRole("navigation", { name: "Path" });
  await vi.waitFor(() => expect(crumb.element().textContent).toContain("Opening"));
  expect(crumb.element().textContent).toContain("Part One");
  await expect.element(page.getByText(/\d+ words/)).toBeVisible();
  await expect.element(page.getByText("Saved")).toBeVisible();
});

test("the Edit menu's find and replace events open the find card on the right field", async () => {
  render(<ProjectWindow view={project(tree([doc("a", "Opening")]))} binderHidden={false} />);
  await row("Opening").click();
  await expect.element(editor()).toBeVisible();
  const card = page.getByRole("search", { name: "Find and replace" });
  await vi.waitFor(() => expect(fake.listenerCount("menu-chosen")).toBeGreaterThan(0));
  await fake.emit("menu-chosen", { action: "find" });
  await expect.element(card).toBeVisible();
  await expect.element(page.getByRole("textbox", { name: "Find" })).toHaveFocus();
  await fake.emit("menu-chosen", { action: "replace" });
  await expect.element(page.getByRole("textbox", { name: "Replace with" })).toHaveFocus();
  expect(document.querySelector<HTMLElement>(".lz-find-replace-row")?.hidden).toBe(false);
});

test("the status bar counts the words a reader sees, and updates on each edit", async () => {
  fake.commands.documentOpen.mockImplementation(async () => ({
    text: "---\ntitle: skipped words\n---\nOne **two** [[Target|three]] %%hidden note%%\n",
    hash: "h",
  }));
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await row("A").click();
  await expect.element(editor()).toBeVisible();
  await expect.element(page.getByText("3 words", { exact: true })).toBeVisible();
  await userEvent.click(editor());
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}`);
  await userEvent.keyboard(" four five");
  await expect.element(page.getByText("5 words", { exact: true })).toBeVisible();
  await userEvent.keyboard(" %%note");
  await expect.element(page.getByText("6 words", { exact: true })).toBeVisible();
  await userEvent.keyboard("%%");
  await expect.element(page.getByText("5 words", { exact: true })).toBeVisible();
});

test("the status bar count of the 10k-word chapter matches the words its builder put in", async () => {
  const made = chapter(10_000);
  fake.commands.documentOpen.mockImplementation(async () => ({ text: made.text, hash: "h" }));
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await row("A").click();
  await expect.element(page.getByText(`${made.words} words`, { exact: true })).toBeVisible();
});

const scroller = () => document.querySelector(".binder-scroll") as HTMLElement;

test("the grip sits outside the Binder scroller and the scroller has no sideways scroll", async () => {
  const docs = Array.from({ length: 60 }, (_, i) => doc(`d${i}`, `Chapter ${i}`));
  await render(<ProjectWindow view={project(tree(docs))} binderHidden={false} />);
  const grip = document.querySelector(".grip") as HTMLElement;
  (document.querySelector(".binder") as HTMLElement).style.height = "300px";
  expect(scroller().contains(grip)).toBe(false);
  expect(grip.parentElement).toBe(scroller().parentElement);
  expect(getComputedStyle(scroller()).overflowY).toBe("auto");
  expect(scroller().scrollHeight).toBeGreaterThan(scroller().clientHeight);
  expect(scroller().scrollWidth).toBeLessThanOrEqual(scroller().clientWidth);
  scroller().scrollTop = 200;
  const box = grip.getBoundingClientRect();
  expect(box.top).toBe(scroller().parentElement?.getBoundingClientRect().top);
});

test("the Binder scrollbar is thin and themed, and its width does not change when rows overflow", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  const style = getComputedStyle(scroller());
  expect(style.scrollbarWidth).toBe("thin");
  expect(style.scrollbarGutter).toContain("stable");
  const before = (document.querySelector(".tree") as HTMLElement).getBoundingClientRect().width;
  const docs = Array.from({ length: 60 }, (_, i) => doc(`d${i}`, `Chapter ${i}`));
  await render(<ProjectWindow view={project(tree(docs))} binderHidden={false} />);
  const after = (document.querySelector(".tree") as HTMLElement).getBoundingClientRect().width;
  expect(after).toBe(before);
});

test("Binder rows use the row height token", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  const token = getComputedStyle(document.documentElement).getPropertyValue("--lz-row-height");
  expect(token.trim()).toBe("28px");
  const row = document.querySelector(".brow") as HTMLElement;
  expect(row.getBoundingClientRect().height).toBe(28);
});

test("the scrollbar thumb colour follows the light and dark theme", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  const root = document.documentElement;
  root.dataset.theme = "light";
  const light = getComputedStyle(scroller()).scrollbarColor;
  root.dataset.theme = "dark";
  const dark = getComputedStyle(scroller()).scrollbarColor;
  delete root.dataset.theme;
  expect(light).not.toBe(dark);
  expect(light).toContain("128, 134, 143");
});

/** A drag of `from` onto the Trash header. */
async function dropOnTrash(from: HTMLElement) {
  const to = page.getByRole("treeitem", { name: "Trash", exact: true }).element() as HTMLElement;
  const data = new DataTransfer();
  const fire = (target: HTMLElement, type: string, clientY = 0) =>
    target.dispatchEvent(
      new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientY }),
    );
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
  const box = to.getBoundingClientRect();
  const y = box.top + box.height / 2;
  fire(from, "dragstart");
  await settle();
  fire(to, "dragover", y);
  await settle();
  fire(to, "drop", y);
  fire(from, "dragend");
  await settle();
}

test("a drop on the Trash offers Undo, which puts the Item back and closes the toast", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await dropOnTrash(row("A").element() as HTMLElement);
  await vi.waitFor(() => expect(fake.commands.itemTrash).toHaveBeenCalledWith("a"));
  await expect.element(page.getByText("Moved “A” to the Trash.")).toBeVisible();
  expect(fake.commands.itemPutBack).not.toHaveBeenCalled();
  await page.getByRole("button", { name: "Undo" }).click();
  await vi.waitFor(() => expect(fake.commands.itemPutBack).toHaveBeenCalledWith("a"));
  expect(document.querySelector(".toast")).toBeNull();
});

test("a drop on the Trash that fails shows no Undo toast", async () => {
  fake.commands.itemTrash.mockRejectedValue({ kind: "Io" });
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await dropOnTrash(row("A").element() as HTMLElement);
  await vi.waitFor(() => expect(fake.commands.itemTrash).toHaveBeenCalled());
  expect(document.querySelector(".toast")).toBeNull();
});

async function expectUndoPutsBack() {
  await expect.element(page.getByText("Moved “A” to the Trash.")).toBeVisible();
  expect(fake.commands.itemPutBack).not.toHaveBeenCalled();
  await page.getByRole("button", { name: "Undo" }).click();
  await vi.waitFor(() => expect(fake.commands.itemPutBack).toHaveBeenCalledWith("a"));
  expect(document.querySelector(".toast")).toBeNull();
}

test("Delete offers Undo, which puts the Item back", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await row("A").click();
  await focusTree();
  await userEvent.keyboard("{Delete}");
  await vi.waitFor(() => expect(fake.commands.itemTrash).toHaveBeenCalledWith("a"));
  await expectUndoPutsBack();
});

test("the context menu's Move to Trash offers Undo, which puts the Item back", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await row("A").click({ button: "right" });
  await page.getByRole("menuitem", { name: /^Move to Trash/ }).click();
  await vi.waitFor(() => expect(fake.commands.itemTrash).toHaveBeenCalledWith("a"));
  await expectUndoPutsBack();
});

test("the menu bar's Move to Trash offers Undo, which puts the Item back", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await row("A").click();
  await vi.waitFor(() => expect(fake.listenerCount("menu-chosen")).toBeGreaterThan(0));
  await fake.emit("menu-chosen", { action: "move_to_trash" });
  await vi.waitFor(() => expect(fake.commands.itemTrash).toHaveBeenCalledWith("a"));
  await expectUndoPutsBack();
});

test("a Delete that fails shows no Undo toast", async () => {
  fake.commands.itemTrash.mockRejectedValue({ kind: "Io" });
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await row("A").click();
  await focusTree();
  await userEvent.keyboard("{Delete}");
  await vi.waitFor(() => expect(fake.commands.itemTrash).toHaveBeenCalled());
  await expect.element(page.getByRole("button", { name: "Undo" })).not.toBeInTheDocument();
});

test("a click on a trashed Document keeps the focus on the Binder, so its keys reach the row", async () => {
  const trashed = { ...tree([]), trash: [doc("t", "Old")] };
  await render(<ProjectWindow view={project(trashed)} binderHidden={false} />);
  await row("Old").click();
  await expect.element(editor()).toHaveTextContent("text of t");

  await userEvent.keyboard("{Delete}");
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await userEvent.keyboard("{Backspace}");
  await vi.waitFor(() => expect(fake.commands.itemPutBack).toHaveBeenCalledWith("t"));
  expect(fake.commands.documentSave).not.toHaveBeenCalled();
});

test("arrowing through Documents keeps the focus on the Binder, and a click still moves it to the editor", async () => {
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "Alpha"), doc("b", "Beta"), doc("c", "Gamma")]))}
      binderHidden={false}
    />,
  );
  await row("Alpha").click();
  await expect.element(editor()).toHaveFocus();
  await focusTree();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(editor()).toHaveTextContent("text of b");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(editor()).toHaveTextContent("text of c");
  await expect.element(page.getByRole("tree", { name: "Binder" })).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(editor()).toHaveTextContent("text of b");
  await expect.element(page.getByRole("tree", { name: "Binder" })).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(editor()).toHaveFocus();

  await focusTree();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(editor()).toHaveTextContent("text of c");
  await focusTree();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(editor()).toHaveTextContent("text of b");
  await expect.element(page.getByRole("tree", { name: "Binder" })).toHaveFocus();
  await row("Beta").click();
  await expect.element(editor()).toHaveFocus();
});

test("Enter on a trashed Document keeps the focus on the Binder", async () => {
  const trashed = { ...tree([]), trash: [doc("t", "Old")] };
  await render(<ProjectWindow view={project(trashed)} binderHidden={false} />);
  await row("Old").click();
  await expect.element(editor()).toHaveTextContent("text of t");
  await focusTree();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("tree", { name: "Binder" })).toHaveFocus();
});

test("a right-click on the open Document leaves the focus on its menu, and a double-click starts a rename", async () => {
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "Alpha"), doc("b", "Beta")]))}
      binderHidden={false}
    />,
  );
  await row("Alpha").click();
  await expect.element(editor()).toHaveFocus();
  await focusTree();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(editor()).toHaveTextContent("text of b");

  await row("Beta").click({ button: "right" });
  await expect.element(page.getByRole("menu")).toBeVisible();
  await vi.waitFor(() => expect(editor().element()).not.toBe(document.activeElement));

  await userEvent.keyboard("{Escape}");
  await row("Beta").dblClick();
  await expect.element(page.getByRole("textbox", { name: "Name" })).toHaveFocus();
});
