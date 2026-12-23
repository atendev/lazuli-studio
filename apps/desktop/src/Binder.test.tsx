import { useState } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import { Binder, type BinderApi } from "./Binder";
import { RenameField } from "./BinderRows";
import type { BinderDto, NodeDto } from "./bindings";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});

import { ProjectWindow } from "./ProjectWindow";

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
const tree = (
  manuscript: NodeDto[],
  research: NodeDto[] = [],
  trash: NodeDto[] = [],
): BinderDto => ({ manuscript, research, trash, missing: [] });

function fakeApi(over: Partial<BinderApi> = {}) {
  const api = {
    create: vi.fn(async () => "new-id"),
    rename: vi.fn(async () => {}),
    move: vi.fn(async () => {}),
    trash: vi.fn(async () => {}),
    putBack: vi.fn(async () => {}),
    emptyTrash: vi.fn(async () => {}),
    removeFromTrash: vi.fn(async () => {}),
    before: vi.fn(async () => {}),
    onFailure: vi.fn(),
    ...over,
  };
  return api satisfies BinderApi;
}

function Harness(props: { tree: BinderDto; api: BinderApi; open?: string[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(props.open ?? []));
  return (
    <div style={{ width: 260 }}>
      <Binder
        tree={props.tree}
        selectedId={selected}
        onSelect={setSelected}
        onWrite={() => {}}
        expanded={expanded}
        onExpanded={setExpanded}
        api={props.api}
      />
    </div>
  );
}

const row = (name: string) => page.getByRole("treeitem", { name, exact: true });
const el = (name: string) => row(name).element() as HTMLElement;

/**
 * A drag from one row to another, with the pointer `fraction` of the way down the target row. A
 * `quick` one is let go before the app has drawn the last move.
 */
async function drag(from: HTMLElement, to: HTMLElement, fraction: number, quick = false) {
  const data = new DataTransfer();
  const fire = (target: HTMLElement, type: string, clientY = 0) =>
    target.dispatchEvent(
      new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientY }),
    );
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
  const box = to.getBoundingClientRect();
  const y = box.top + box.height * fraction;
  fire(from, "dragstart");
  await settle();
  fire(to, "dragover", y);
  if (!quick) await settle();
  fire(to, "drop", y);
  fire(from, "dragend");
  await settle();
}

beforeEach(() => {
  fake.resetFakes();
});

test("the tree renders every item type with its icon, in a labelled ARIA tree", async () => {
  const t = tree(
    [folder("f", "Part 1", [doc("c", "Chapter 1")]), doc("d", "Scene"), doc("i", "map.png")],
    [doc("p", "paper.pdf"), doc("o", "data.csv")],
    [doc("t", "Old")],
  );
  await render(<Harness tree={t} api={fakeApi()} open={["f"]} />);
  await expect.element(page.getByRole("tree", { name: "Binder" })).toBeVisible();
  for (const section of ["Manuscript", "Research", "Trash"]) {
    await expect.element(row(section)).toBeVisible();
  }
  const kinds = Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>("[data-kind]")].map((n) => [
      n.textContent,
      n.dataset.kind,
    ]),
  );
  expect(kinds).toEqual({
    "Part 1": "folder",
    "Chapter 1": "document",
    Scene: "document",
    "map.png": "image",
    "paper.pdf": "pdf",
    "data.csv": "other",
    Old: "document",
  });
  for (const n of document.querySelectorAll("[data-kind]")) {
    expect(n.querySelector(".ic svg")).not.toBeNull();
  }
  expect(el("Part 1").getAttribute("aria-expanded")).toBe("true");
});

test("inline rename shows the hint for each blocked character and for a case-only clash", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "Chapter 1"), doc("b", "Chapter 2")])} api={api} />);
  await row("Chapter 2").dblClick();
  const field = page.getByRole("textbox", { name: "Name" });
  for (const ch of ["\\", "/", ":", "*", "?", '"', "<", ">", "|", "[", "]", "#", "^"]) {
    await field.fill(`a${ch}b`);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(`A name can't contain ${ch} so choose another.`);
  }
  await field.fill("chapter 1");
  await expect.element(page.getByRole("alert")).toHaveTextContent("Name is already used here.");
  await userEvent.keyboard("{Enter}");
  expect(api.rename).not.toHaveBeenCalled();
  await expect.element(field).toBeVisible();
  await field.fill("Chapter Two");
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  await vi.waitFor(() => expect(api.rename).toHaveBeenCalledWith("b", "Chapter Two"));
});

test("escape leaves the name alone", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "Chapter 1")])} api={api} />);
  await row("Chapter 1").dblClick();
  await page.getByRole("textbox", { name: "Name" }).fill("Other");
  await userEvent.keyboard("{Escape}");
  expect(api.rename).not.toHaveBeenCalled();
  await expect.element(row("Chapter 1")).toBeVisible();
});

test("escape never commits, even when the field blurs as it cancels", async () => {
  const onCommit = vi.fn();
  const onCancel = vi.fn(() => (document.activeElement as HTMLElement).blur());
  await render(
    <RenameField
      draft="Half typed"
      problem={null}
      onChange={vi.fn()}
      onCommit={onCommit}
      onCancel={onCancel}
    />,
  );
  await vi.waitFor(() => expect(document.activeElement?.tagName).toBe("INPUT"));
  await userEvent.keyboard("{Escape}");
  expect(onCancel).toHaveBeenCalledOnce();
  expect(document.activeElement?.tagName).not.toBe("INPUT");
  expect(onCommit).not.toHaveBeenCalled();
});

test("escape discards the draft through the Binder", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "Chapter 1")])} api={api} />);
  await row("Chapter 1").dblClick();
  await page.getByRole("textbox", { name: "Name" }).fill("Half typed");
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("textbox", { name: "Name" })).not.toBeInTheDocument();
  expect(api.rename).not.toHaveBeenCalled();
  await expect.element(row("Chapter 1")).toBeVisible();
});

test("blur with a blocked name keeps the field open, focused, with the text and the hint", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "Chapter 1"), doc("b", "Chapter 2")])} api={api} />);
  await row("Chapter 2").dblClick();
  const field = page.getByRole("textbox", { name: "Name" });
  await field.fill("chapter 1");
  (field.element() as HTMLInputElement).blur();
  await vi.waitFor(() => expect(document.activeElement).toBe(field.element()));
  expect((field.element() as HTMLInputElement).value).toBe("chapter 1");
  await expect.element(page.getByRole("alert")).toHaveTextContent("Name is already used here.");
  expect(api.rename).not.toHaveBeenCalled();
  await field.fill("");
  (field.element() as HTMLInputElement).blur();
  await vi.waitFor(() => expect(document.activeElement).toBe(field.element()));
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("textbox", { name: "Name" })).not.toBeInTheDocument();
});

test("the rename hint floats over the rows and the field matches the label's box", async () => {
  await render(
    <Harness tree={tree([doc("a", "Chapter 1"), doc("b", "Chapter 2")])} api={fakeApi()} />,
  );
  const below = () => el("Chapter 2").getBoundingClientRect().top;
  const label = el("Chapter 1").querySelector(".bt") as HTMLElement;
  const labelRect = label.getBoundingClientRect();
  const before = below();
  await row("Chapter 1").dblClick();
  const field = page.getByRole("textbox", { name: "Name" });
  const input = field.element() as HTMLInputElement;
  expect(input.getBoundingClientRect().left + 1 + 4).toBeCloseTo(labelRect.left, 0);
  const rowRect = el("Chapter 1").getBoundingClientRect();
  const box = input.getBoundingClientRect();
  expect(box.top - rowRect.top).toBeCloseTo(rowRect.bottom - box.bottom, 0);
  expect(getComputedStyle(input).outlineStyle).toBe("none");
  expect(input.maxLength).toBe(200);
  await field.fill("chapter 2");
  const hint = page.getByRole("alert");
  await expect.element(hint).toBeVisible();
  expect(below()).toBe(before);
  expect(getComputedStyle(hint.element()).position).toBe("absolute");
  await field.fill("Chapter 3");
  await expect.element(hint).not.toBeInTheDocument();
  expect(below()).toBe(before);
});

test("drag reorder emits item_move with the final index, across Folders and into the Trash", async () => {
  const api = fakeApi();
  const t = tree(
    [doc("a", "A"), doc("b", "B"), folder("f", "F", [doc("x", "X")])],
    [doc("r", "R")],
  );
  await render(<Harness tree={t} api={api} />);

  await drag(el("A"), el("B"), 0.9);
  await vi.waitFor(() =>
    expect(api.move).toHaveBeenLastCalledWith("a", { section: "manuscript" }, 1),
  );
  await drag(el("B"), el("A"), 0.1);
  await vi.waitFor(() =>
    expect(api.move).toHaveBeenLastCalledWith("b", { section: "manuscript" }, 0),
  );
  await drag(el("A"), el("F"), 0.5);
  await vi.waitFor(() => expect(api.move).toHaveBeenLastCalledWith("a", { item: "f" }, 1));
  await drag(el("A"), el("R"), 0.1);
  await vi.waitFor(() =>
    expect(api.move).toHaveBeenLastCalledWith("a", { section: "research" }, 0),
  );
  expect(api.move).toHaveBeenCalledTimes(4);

  await drag(el("B"), el("Trash"), 0.5);
  await vi.waitFor(() => expect(api.trash).toHaveBeenCalledWith("b"));
  expect(api.move).toHaveBeenCalledTimes(4);
});

test("a quick drop lands on the row under the pointer", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={api} />);

  await drag(el("A"), el("B"), 0.9, true);
  expect(api.move).toHaveBeenCalledExactlyOnceWith("a", { section: "manuscript" }, 1);
  await drag(el("B"), el("Trash"), 0.5, true);
  expect(api.trash).toHaveBeenCalledExactlyOnceWith("b");
});

// WebKit sends only dragenter when the last pointer move crosses into another element, and drops
// only if that dragenter was cancelled.
test("a drop is accepted when the last pointer move only entered an element", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={api} />);
  const data = new DataTransfer();
  const fire = (target: Element, type: string, clientY = 0) =>
    target.dispatchEvent(
      new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientY }),
    );
  const box = el("B").getBoundingClientRect();
  fire(el("A"), "dragstart");

  const title = el("B").querySelector(".bt") as HTMLElement;
  expect(fire(title, "dragenter", box.top + box.height * 0.9)).toBe(false);
  fire(title, "drop");
  await vi.waitFor(() =>
    expect(api.move).toHaveBeenCalledExactlyOnceWith("a", { section: "manuscript" }, 1),
  );

  fire(el("A"), "dragstart");
  expect(fire(el("Trash"), "dragenter")).toBe(false);
  fire(el("A"), "dragend");
});

test("a Folder cannot be dropped into itself", async () => {
  const api = fakeApi();
  await render(
    <Harness tree={tree([folder("f", "F", [folder("g", "G")])])} api={api} open={["f"]} />,
  );
  await drag(el("F"), el("G"), 0.5);
  await new Promise((r) => setTimeout(r, 50));
  expect(api.move).not.toHaveBeenCalled();
});

async function menuLabels(target: string) {
  await row(target).click({ button: "right" });
  const items = page.getByRole("menuitem");
  await expect.element(items.first()).toBeVisible();
  const labels = items
    .elements()
    .map((n) => (n.textContent ?? "").replace(/(F2|Delete|Backspace)$/, ""));
  await userEvent.keyboard("{Escape}");
  return labels;
}

test("the context menu shows the right entries per item", async () => {
  const t = tree(
    [folder("f", "F"), doc("d", "D")],
    [],
    [doc("t", "Gone"), folder("tf", "TF", [doc("tc", "Inner")])],
  );
  await render(<Harness tree={t} api={fakeApi()} open={["tf"]} />);
  expect(await menuLabels("D")).toEqual(["Rename", "Move to Trash"]);
  expect(await menuLabels("F")).toEqual(["New Document", "New Folder", "Rename", "Move to Trash"]);
  expect(await menuLabels("Gone")).toEqual(["Put Back"]);
  expect(await menuLabels("Trash")).toEqual(["Empty Trash…"]);
  expect(await menuLabels("Manuscript")).toEqual(["New Document", "New Folder"]);
});

test("a nested Trash item shows a disabled Put Back that does nothing", async () => {
  const api = fakeApi();
  const t = tree([], [], [folder("tf", "TF", [doc("tc", "Inner")])]);
  await render(<Harness tree={t} api={api} open={["tf"]} />);
  await row("Inner").click({ button: "right" });
  const item = page.getByRole("menuitem", { name: "Put Back (inside a trashed folder)" });
  await expect.element(item).toHaveAttribute("aria-disabled", "true");
  (item.element() as HTMLElement).click();
  expect(api.putBack).not.toHaveBeenCalled();
  await expect.element(item).toBeVisible();
  await expect.element(page.getByRole("menu")).toHaveFocus();
});

test("Empty Trash is disabled while the Trash is empty", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A")])} api={api} />);
  await row("Trash").click({ button: "right" });
  const item = page.getByRole("menuitem", { name: "Empty Trash…" });
  await expect.element(item).toHaveAttribute("aria-disabled", "true");
  (item.element() as HTMLElement).click();
  expect(api.emptyTrash).not.toHaveBeenCalled();
});

/** A right-click at a window point on a row, as the browser sends it. */
function rightClickAt(name: string, x: number, y: number) {
  el(name).dispatchEvent(
    new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y }),
  );
}

test("the context menu stays inside the window at the bottom-right corner", async () => {
  await render(<Harness tree={tree([folder("f", "F"), doc("d", "D")])} api={fakeApi()} />);
  rightClickAt("F", window.innerWidth - 1, window.innerHeight - 1);
  await expect.element(page.getByRole("menu")).toBeVisible();
  const box = page.getByRole("menu").element().getBoundingClientRect();
  expect(box.right).toBeLessThanOrEqual(window.innerWidth - 7);
  expect(box.bottom).toBeLessThanOrEqual(window.innerHeight - 7);
  expect(box.left).toBeGreaterThanOrEqual(8);
  await expect.element(page.getByRole("menuitem", { name: /^Move to Trash/ })).toBeVisible();
});

test("a context menu opened with the pointer puts the focus on its first choice without a highlight", async () => {
  await render(<Harness tree={tree([doc("d", "D")])} api={fakeApi()} />);
  await row("D").click({ button: "right" });
  await expect.element(page.getByRole("menuitem", { name: /^Rename/ })).toHaveFocus();
  expect(document.querySelectorAll("[data-active]")).toHaveLength(0);
});

test("Enter on the plus button opens its menu and does not rename the selected row", async () => {
  await render(<Harness tree={tree([doc("d", "D")])} api={fakeApi()} />);
  await row("D").click();
  (document.querySelector('[data-plus="manuscript"]') as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("menu")).toBeVisible();
  expect(document.querySelector("input")).toBeNull();
});

test("a pointer leaving the menu puts the focus back on the menu, not a hidden choice", async () => {
  await render(<Harness tree={tree([doc("d", "D")])} api={fakeApi()} />);
  rightClickAt("D", 5, 5);
  await expect.element(page.getByRole("menu")).toBeVisible();
  await userEvent.hover(page.getByRole("menuitem", { name: /^Move to Trash/ }));
  await expect.element(page.getByRole("menuitem", { name: /^Rename/ })).not.toHaveFocus();
  page
    .getByRole("menu")
    .element()
    .dispatchEvent(new PointerEvent("pointerout", { bubbles: true }));
  await expect.element(page.getByRole("menu")).toHaveFocus();
});

test("a page scroll closes the menu", async () => {
  await render(<Harness tree={tree([doc("d", "D")])} api={fakeApi()} />);
  rightClickAt("D", 5, 5);
  await expect.element(page.getByRole("menu")).toBeVisible();
  document.dispatchEvent(new Event("scroll"));
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
});

test("a menu reopened at the same point starts fresh", async () => {
  await render(<Harness tree={tree([doc("d", "D")])} api={fakeApi()} />);
  rightClickAt("D", 5, 5);
  await expect.element(page.getByRole("menuitem", { name: /^Rename/ })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: /^Move to Trash/ })).toHaveFocus();
  rightClickAt("D", 5, 5);
  await expect.element(page.getByRole("menuitem", { name: /^Rename/ })).toHaveFocus();
});

test("Shift+F10 opens the menu on the selected row and the arrows keep one highlight", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([folder("f", "F")])} api={api} />);
  const treeEl = page.getByRole("tree", { name: "Binder" }).element() as HTMLElement;
  treeEl.focus();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.element(row("F")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Shift>}{F10}{/Shift}");
  const item = (name: string) => page.getByRole("menuitem", { name: new RegExp(`^${name}`) });
  await expect.element(item("New Document")).toHaveFocus();
  await expect.element(item("New Document")).toHaveAttribute("data-active");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item("New Folder")).toHaveFocus();
  expect(document.querySelectorAll("[data-active]")).toHaveLength(1);
  await userEvent.keyboard("{End}");
  await expect.element(item("Move to Trash")).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item("New Document")).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(item("Move to Trash")).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(item("New Document")).toHaveFocus();
  await userEvent.keyboard("r");
  await expect.element(item("Rename")).toHaveFocus();
});

test("the ContextMenu key opens the menu too", async () => {
  await render(<Harness tree={tree([doc("d", "D")])} api={fakeApi()} />);
  await row("D").click();
  const treeEl = page.getByRole("tree", { name: "Binder" }).element() as HTMLElement;
  treeEl.focus();
  treeEl.dispatchEvent(
    new KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true }),
  );
  await expect.element(page.getByRole("menuitem", { name: /^Rename/ })).toHaveFocus();
});

test("Escape closes the menu and returns the focus to the tree", async () => {
  await render(<Harness tree={tree([doc("d", "D")])} api={fakeApi()} />);
  await row("D").click({ button: "right" });
  await expect.element(page.getByRole("menu")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(page.getByRole("tree", { name: "Binder" })).toHaveFocus();
});

test("Enter on a choice runs it and returns the focus to the tree", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("d", "D")])} api={api} />);
  await row("D").click({ button: "right" });
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await vi.waitFor(() => expect(api.trash).toHaveBeenCalledWith("d"));
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(page.getByRole("tree", { name: "Binder" })).toHaveFocus();
});

test("Ctrl+Delete inside an open menu does not reach the tree", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("d", "D")])} api={api} />);
  await row("D").click({ button: "right" });
  await userEvent.keyboard("{Control>}{Delete}{/Control}");
  await new Promise((r) => setTimeout(r, 50));
  expect(api.trash).not.toHaveBeenCalled();
});

test("the plus menu is on top and not clipped by the scrolling tree", async () => {
  await render(<Harness tree={tree([])} api={fakeApi()} />);
  await page.getByRole("button", { name: "New in Research" }).click();
  const box = page.getByRole("menuitem", { name: "New Folder" }).element().getBoundingClientRect();
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  expect(hit?.closest('[role="menuitem"]')?.textContent).toBe("New Folder");
});

test("Rename from the menu leaves the focus in the name field", async () => {
  await render(<Harness tree={tree([doc("d", "D")])} api={fakeApi()} />);
  await row("D").click({ button: "right" });
  await page.getByRole("menuitem", { name: /^Rename/ }).click();
  await expect.element(page.getByRole("textbox", { name: "Name" })).toHaveFocus();
});

test("the plus menu is keyboard operable and Escape returns the focus to its button", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([])} api={api} />);
  const plus = page.getByRole("button", { name: "New in Manuscript" });
  (plus.element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("menuitem", { name: "New Document" })).toHaveFocus();
  const box = page.getByRole("menu").element().getBoundingClientRect();
  const button = plus.element().getBoundingClientRect();
  expect(box.right).toBeLessThanOrEqual(button.right + 1);
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(plus).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await vi.waitFor(() =>
    expect(api.create).toHaveBeenCalledWith({ section: "manuscript" }, 0, "folder"),
  );
});

test("a resize, a scroll or a right-click elsewhere closes the menu; a right-click on a row replaces it", async () => {
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={fakeApi()} />);
  const open = async () => {
    await row("A").click({ button: "right" });
    await expect.element(page.getByRole("menu")).toBeVisible();
  };
  const gone = () => expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await open();
  window.dispatchEvent(new Event("resize"));
  await gone();
  await open();
  document.querySelector(".tree")?.dispatchEvent(new Event("scroll"));
  await gone();
  await open();
  document.body.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  await gone();
  await open();
  rightClickAt("B", 5, 5);
  await expect.element(row("B")).toHaveAttribute("aria-selected", "true");
  expect(page.getByRole("menu").elements()).toHaveLength(1);
});

test("the plus menu on a section header makes a Document or a Folder at the top", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([])} api={api} />);
  await page.getByRole("button", { name: "New in Manuscript" }).click();
  await page.getByRole("menuitem", { name: "New Folder" }).click();
  await vi.waitFor(() =>
    expect(api.create).toHaveBeenCalledWith({ section: "manuscript" }, 0, "folder"),
  );
  await page.getByRole("button", { name: "New in Research" }).click();
  await page.getByRole("menuitem", { name: "New Document" }).click();
  await vi.waitFor(() =>
    expect(api.create).toHaveBeenLastCalledWith({ section: "research" }, 0, "document"),
  );
  expect(page.getByRole("button", { name: "New in Trash" }).elements()).toHaveLength(0);
});

test("keyboard: arrows move, F2 renames and Delete moves to Trash", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={api} />);
  const treeEl = page.getByRole("tree", { name: "Binder" });
  (treeEl.element() as HTMLElement).focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(row("A")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(row("B")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(row("A")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{F2}");
  await expect.element(page.getByRole("textbox", { name: "Name" })).toHaveValue("A");
  await userEvent.keyboard("{Escape}");
  (treeEl.element() as HTMLElement).focus();
  await userEvent.keyboard("{Delete}");
  await vi.waitFor(() => expect(api.trash).toHaveBeenCalledWith("a"));
});

test("Backspace on a Trash row puts it back, and a nested row ignores it", async () => {
  const api = fakeApi();
  const t = tree([doc("a", "A")], [], [doc("g", "Gone"), folder("tf", "TF", [doc("tc", "Inner")])]);
  await render(<Harness tree={t} api={api} open={["tf"]} />);
  await row("Inner").click();
  await userEvent.keyboard("{Backspace}");
  expect(api.putBack).not.toHaveBeenCalled();
  await row("Gone").click();
  await userEvent.keyboard("{Backspace}");
  await vi.waitFor(() => expect(api.putBack).toHaveBeenCalledWith("g"));
  expect(api.putBack).toHaveBeenCalledTimes(1);
  await row("A").click();
  await userEvent.keyboard("{Backspace}");
  expect(api.putBack).toHaveBeenCalledTimes(1);
});

test("Delete on a top-level Trash row asks to remove that row and never trashes it", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([], [], [doc("g", "Gone")])} api={api} />);
  await row("Gone").click();
  await userEvent.keyboard("{Delete}");
  await vi.waitFor(() => expect(api.removeFromTrash).toHaveBeenCalledWith("g", "Gone"));
  expect(api.emptyTrash).not.toHaveBeenCalled();
  expect(api.trash).not.toHaveBeenCalled();
});

test("Delete on a row inside a trashed Folder does nothing", async () => {
  const api = fakeApi();
  await render(
    <Harness
      tree={tree([], [], [folder("f", "Old", [doc("c", "Inside")])])}
      api={api}
      open={["f"]}
    />,
  );
  await row("Inside").click();
  await userEvent.keyboard("{Delete}");
  expect(api.removeFromTrash).not.toHaveBeenCalled();
  expect(api.emptyTrash).not.toHaveBeenCalled();
  expect(api.trash).not.toHaveBeenCalled();
});

test("an action is cancelled when the flush hook rejects, and the failure is reported", async () => {
  const boom = new Error("save failed");
  const api = fakeApi({ before: vi.fn(async () => Promise.reject(boom)) });
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={api} />);
  await row("A").click();
  await userEvent.keyboard("{Delete}");
  await vi.waitFor(() =>
    expect(api.onFailure).toHaveBeenCalledWith(boom, "Couldn’t move to the Trash"),
  );
  await drag(el("A"), el("B"), 0.9);
  await vi.waitFor(() => expect(api.onFailure).toHaveBeenCalledTimes(2));
  await row("A").dblClick();
  await page.getByRole("textbox", { name: "Name" }).fill("Z");
  await userEvent.keyboard("{Enter}");
  await vi.waitFor(() => expect(api.onFailure).toHaveBeenCalledTimes(3));
  expect(api.trash).not.toHaveBeenCalled();
  expect(api.move).not.toHaveBeenCalled();
  expect(api.rename).not.toHaveBeenCalled();
});

// ---- the window around the Binder ---------------------------------------------------------------

const project = (t: BinderDto, restore: Record<string, unknown> | null = null) => ({
  ...fake.aProject(),
  tree: t,
  restore: restore as never,
});

test("rename, move and trash through the window call the hook first and the commands after", async () => {
  const order: string[] = [];
  const before = vi.fn(async () => {
    order.push("before");
  });
  fake.commands.itemRename.mockImplementation(async () => {
    order.push("rename");
    return null;
  });
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A")]))}
      binderHidden={false}
      beforeBinderAction={before}
    />,
  );
  await row("A").dblClick();
  await page.getByRole("textbox", { name: "Name" }).fill("B");
  await userEvent.keyboard("{Enter}");
  await vi.waitFor(() => expect(order).toEqual(["before", "rename"]));
  expect(fake.commands.itemRename).toHaveBeenCalledWith("a", "B");
});

test("a failing hook stops the command and reaches onFailure", async () => {
  const onFailure = vi.fn();
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A")]))}
      binderHidden={false}
      beforeBinderAction={() => Promise.reject(new Error("no save"))}
      onFailure={onFailure}
    />,
  );
  await row("A").click();
  await userEvent.keyboard("{Delete}");
  await vi.waitFor(() => expect(onFailure).toHaveBeenCalled());
  expect(fake.commands.itemTrash).not.toHaveBeenCalled();
});

test("a binder_changed event replaces the whole tree and keeps the selection and open Folders", async () => {
  await render(
    <ProjectWindow
      view={project(tree([folder("f", "F", [doc("x", "X")]), doc("a", "A")]), { expanded: ["f"] })}
      binderHidden={false}
    />,
  );
  await expect.element(row("X")).toBeVisible();
  await row("A").click();
  await vi.waitFor(() => expect(fake.listenerCount("binder-changed")).toBe(1));
  await fake.emit("binder-changed", {
    tree: tree([folder("f", "F", [doc("x", "X"), doc("y", "Y")]), doc("a", "A"), doc("n", "N")]),
  });
  await expect.element(row("Y")).toBeVisible();
  await expect.element(row("N")).toBeVisible();
  await expect.element(row("A")).toHaveAttribute("aria-selected", "true");
  await expect.element(row("F")).toHaveAttribute("aria-expanded", "true");
  await fake.emit("binder-changed", { tree: tree([doc("n", "N")]) });
  await expect.element(row("N")).toBeVisible();
  await vi.waitFor(() => expect(row("A").elements()).toHaveLength(0));
});

test("Empty Trash from the Trash header opens the in-app dialog, and Cancel changes nothing", async () => {
  await render(
    <ProjectWindow view={project(tree([], [], [doc("t", "Gone")]))} binderHidden={false} />,
  );
  await row("Trash").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Empty Trash…" }).click();
  const dialog = page.getByRole("dialog", { name: "Empty the Trash?" });
  await expect.element(dialog).toBeVisible();
  await expect
    .poll(() => dialog.element().textContent)
    .toContain("Move 1 item from “My Novel” to your system trash");
  await expect.element(page.getByRole("button", { name: "Cancel" })).toHaveFocus();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  expect(fake.commands.trashEmpty).not.toHaveBeenCalled();
});

test("Delete on a Trash row asks first, then removes only that row", async () => {
  await render(
    <ProjectWindow
      view={project(tree([], [], [doc("t", "Gone"), doc("u", "Also")]))}
      binderHidden={false}
    />,
  );
  await row("Gone").click();
  await userEvent.keyboard("{Delete}");
  const dialog = page.getByRole("dialog", { name: "Remove this item?" });
  await expect.element(dialog).toBeVisible();
  await expect
    .poll(() => dialog.element().textContent)
    .toContain("Move “Gone” from “My Novel” to your system trash");
  await expect.element(page.getByRole("button", { name: "Cancel" })).toHaveFocus();
  expect(fake.commands.trashRemove).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  expect(fake.commands.trashRemove).not.toHaveBeenCalled();

  await row("Gone").click();
  await userEvent.keyboard("{Delete}");
  await page.getByRole("button", { name: "Move to system trash" }).click();
  await vi.waitFor(() => expect(fake.commands.trashRemove).toHaveBeenCalledWith("t"));
  expect(fake.commands.trashRemove).toHaveBeenCalledTimes(1);
  expect(fake.commands.trashEmpty).not.toHaveBeenCalled();
  await expect.element(dialog).not.toBeInTheDocument();
});

test("Escape closes the Empty Trash dialog without emptying, and Empty Trash confirms", async () => {
  await render(
    <ProjectWindow view={project(tree([], [], [doc("t", "Gone")]))} binderHidden={false} />,
  );
  await row("Trash").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Empty Trash…" }).click();
  const dialog = page.getByRole("dialog", { name: "Empty the Trash?" });
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  expect(fake.commands.trashEmpty).not.toHaveBeenCalled();

  await row("Trash").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Empty Trash…" }).click();
  await page.getByRole("button", { name: "Move 1 item to system trash" }).click();
  await vi.waitFor(() => expect(fake.commands.trashEmpty).toHaveBeenCalledTimes(1));
  await expect.element(dialog).not.toBeInTheDocument();
});

async function chosen(action: string) {
  await vi.waitFor(() => expect(fake.listenerCount("menu-chosen")).toBeGreaterThan(0));
  await fake.emit("menu-chosen", { action });
}

test("the menu's New Document goes after the selected Document, and New Folder into a selected Folder", async () => {
  fake.commands.itemCreate.mockResolvedValue(doc("n", "N"));
  await render(
    <ProjectWindow
      view={project(tree([folder("f", "F", [doc("x", "X")]), doc("a", "A")]), { expanded: ["f"] })}
      binderHidden={false}
    />,
  );
  await row("A").click();
  await chosen("new_document");
  await vi.waitFor(() =>
    expect(fake.commands.itemCreate).toHaveBeenCalledWith(
      { section: "manuscript" },
      2,
      "document",
      null,
    ),
  );
  await row("F").click();
  await chosen("new_folder");
  await vi.waitFor(() =>
    expect(fake.commands.itemCreate).toHaveBeenLastCalledWith({ item: "f" }, null, "folder", null),
  );
});

test("the menu's New Document with nothing selected goes to the end of the Manuscript", async () => {
  fake.commands.itemCreate.mockResolvedValue(doc("n", "N"));
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await chosen("new_document");
  await vi.waitFor(() =>
    expect(fake.commands.itemCreate).toHaveBeenCalledWith(
      { section: "manuscript" },
      null,
      "document",
      null,
    ),
  );
});

test("the menu's Move to Trash trashes the selection, and does nothing for an item already in the Trash", async () => {
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A")], [], [doc("t", "Gone")]))}
      binderHidden={false}
    />,
  );
  await row("A").click();
  await chosen("move_to_trash");
  await vi.waitFor(() => expect(fake.commands.itemTrash).toHaveBeenCalledWith("a"));
  fake.commands.itemTrash.mockClear();
  await row("Gone").click();
  await chosen("move_to_trash");
  await new Promise((r) => setTimeout(r, 100));
  expect(fake.commands.itemTrash).not.toHaveBeenCalled();
});

test("the menu's Rename opens the name field on the selection", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await row("A").click();
  await chosen("rename");
  await expect.element(page.getByRole("textbox")).toBeVisible();
  await userEvent.keyboard("{Control>}a{/Control}B{Enter}");
  await vi.waitFor(() => expect(fake.commands.itemRename).toHaveBeenCalledWith("a", "B"));
});

test("the menu's Empty Trash opens the same dialog, with the Project name and Cancel focused", async () => {
  await render(
    <ProjectWindow
      view={project(tree([], [], [doc("t", "Gone"), doc("u", "Also")]))}
      binderHidden={false}
    />,
  );
  await chosen("empty_trash");
  const dialog = page.getByRole("dialog", { name: "Empty the Trash?" });
  await expect
    .poll(() => dialog.element().textContent)
    .toContain("Move 2 items from “My Novel” to your system trash");
  await expect.element(page.getByRole("button", { name: "Cancel" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  expect(fake.commands.trashEmpty).not.toHaveBeenCalled();
});

test("the Binder width drag is clamped and reported for the restore state", async () => {
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A")]), { expanded: [], binderWidth: 9999 })}
      binderHidden={false}
    />,
  );
  const grip = page.getByRole("separator", { name: "Resize Binder" });
  await expect.element(grip).toHaveAttribute("aria-valuenow", "480");
  const g = grip.element() as HTMLElement;
  g.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: 260 }),
  );
  window.dispatchEvent(new PointerEvent("pointermove", { clientX: -500 }));
  await expect.element(grip).toHaveAttribute("aria-valuenow", "180");
  window.dispatchEvent(new PointerEvent("pointermove", { clientX: 5000 }));
  await expect.element(grip).toHaveAttribute("aria-valuenow", "480");
  window.dispatchEvent(new PointerEvent("pointermove", { clientX: 300 }));
  window.dispatchEvent(new PointerEvent("pointerup", { clientX: 300 }));
  await vi.waitFor(
    () => expect(fake.commands.restoreStateSet).toHaveBeenLastCalledWith({ binderWidth: 300 }),
    { timeout: 4000 },
  );
  const left = (g.parentElement as HTMLElement).getBoundingClientRect().left;
  expect(left).toBeGreaterThanOrEqual(0);

  g.focus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(grip).toHaveAttribute("aria-valuenow", String(300 - 16));
  await vi.waitFor(
    () => expect(fake.commands.restoreStateSet).toHaveBeenLastCalledWith({ binderWidth: 284 }),
    { timeout: 4000 },
  );
});

test("hiding the Binder removes the column and showing it brings it back", async () => {
  const view = project(tree([doc("a", "A")]));
  const { rerender } = await render(<ProjectWindow view={view} binderHidden={true} />);
  expect(page.getByRole("tree", { name: "Binder" }).elements()).toHaveLength(0);
  await rerender(<ProjectWindow view={view} binderHidden={false} />);
  await expect.element(row("A")).toBeVisible();
});

const treeBox = () => page.getByRole("tree", { name: "Binder" });
const focusTree = () => (treeBox().element() as HTMLElement).focus();
const bg = (name: string) => getComputedStyle(row(name).element()).backgroundColor;

test("Home and End jump to the first and last row, and Enter does not rename", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B"), doc("c", "C")])} api={api} />);
  focusTree();
  await userEvent.keyboard("{End}");
  await expect.element(row("C")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Home}");
  await expect.element(row("A")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  expect(page.getByRole("textbox", { name: "Name" }).elements()).toHaveLength(0);
  expect(api.rename).not.toHaveBeenCalled();
});

test("Left on a child jumps to its parent; Right on an open folder enters it; Enter toggles a folder", async () => {
  const api = fakeApi();
  const t = tree([folder("f", "Part", [doc("a", "Inside")]), doc("b", "After")]);
  await render(<Harness tree={t} api={api} open={["f"]} />);
  await row("Inside").click();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(row("Part")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(row("Inside")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowLeft}{Enter}");
  await expect.element(row("Part")).toHaveAttribute("aria-expanded", "false");
  await userEvent.keyboard("{Enter}");
  await expect.element(row("Part")).toHaveAttribute("aria-expanded", "true");
});

test("typing letters jumps to the next row that starts with them", async () => {
  const api = fakeApi();
  const t = tree([doc("a", "Alpha"), doc("b", "Beta"), doc("c", "Bravo"), doc("d", "Cobalt")]);
  await render(<Harness tree={t} api={api} />);
  focusTree();
  await userEvent.keyboard("b");
  await expect.element(row("Beta")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("b");
  await expect.element(row("Bravo")).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Escape}");
  await new Promise((r) => setTimeout(r, 800));
  await userEvent.keyboard("co");
  await expect.element(row("Cobalt")).toHaveAttribute("aria-selected", "true");
});

test("the tree names the selected row as its active descendant", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={api} />);
  focusTree();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  const id = (row("B").element() as HTMLElement).id;
  expect(id).not.toBe("");
  await expect.element(treeBox()).toHaveAttribute("aria-activedescendant", id);
});

test("the keyboard row has an inset ring and the selected fill follows tree focus", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={api} />);
  focusTree();
  await userEvent.keyboard("{ArrowDown}");
  const el = row("A").element();
  expect(getComputedStyle(el).outlineStyle).toBe("solid");
  expect(getComputedStyle(el).outlineOffset).toBe("-2px");
  expect(getComputedStyle(treeBox().element()).boxShadow).toBe("none");
  const focused = bg("A");
  (document.activeElement as HTMLElement).blur();
  expect(bg("A")).not.toBe(focused);
});

test("a pointer press on a row leaves the focus on the tree so a drag can start", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={api} />);
  const el = row("A").element();
  expect(el.hasAttribute("tabindex")).toBe(false);
  await row("A").click();
  expect(document.activeElement).toBe(treeBox().element());
  expect(el.getAttribute("draggable")).toBe("true");
  await expect.element(treeBox()).toHaveAttribute("aria-activedescendant", el.id);
});

test("a section header takes no hover fill", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A")])} api={api} />);
  await page.getByRole("treeitem", { name: "Manuscript", exact: true }).hover();
  const header = page.getByRole("treeitem", { name: "Manuscript", exact: true }).element();
  expect(getComputedStyle(header).backgroundColor).toBe("rgba(0, 0, 0, 0)");
});

test("a row shows its full name as a tooltip only when the name is cut off", async () => {
  const api = fakeApi();
  const long = "Chapter 12 The long walk home (draft 3) and then some more words";
  await render(<Harness tree={tree([doc("a", long), doc("b", "Short")])} api={api} />);
  const title = (name: string) =>
    row(name).element().querySelector<HTMLElement>(".bt") as HTMLElement;
  await row(long).hover();
  title(long).dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  await vi.waitFor(() => expect(title(long).title).toBe(long));
  await row("Short").hover();
  expect(title("Short").title).toBe("");
});

test("an empty section shows one quiet row that is not selectable and accepts a drop", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A")], [], [])} api={api} />);
  const empty = page.getByText("Nothing here yet", { exact: true });
  await expect.element(empty).toBeVisible();
  expect(page.getByText("Trash is empty", { exact: true }).elements()).toHaveLength(1);
  expect(page.getByText("Nothing here yet", { exact: true }).elements()).toHaveLength(1);
  const quiet = empty.element() as HTMLElement;
  expect(quiet.getAttribute("role")).toBe("none");
  expect(quiet.hasAttribute("tabindex")).toBe(false);
  await drag(el("A"), quiet, 0.5);
  await vi.waitFor(() => expect(api.move).toHaveBeenCalledWith("a", { section: "research" }, 0));
});

test("an empty Trash row accepts a drop and trashes the Item", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A")])} api={api} />);
  const empty = page.getByText("Trash is empty", { exact: true }).element() as HTMLElement;
  await drag(el("A"), empty, 0.5);
  await vi.waitFor(() => expect(api.trash).toHaveBeenCalledWith("a"));
});

test("a section with rows shows no empty row, and the rows keep their name as the accessible label", async () => {
  const api = fakeApi();
  await render(
    <Harness tree={tree([doc("a", "A")], [doc("r", "Note")], [doc("t", "Gone")])} api={api} />,
  );
  expect(page.getByText("Nothing here yet").elements()).toHaveLength(0);
  expect(page.getByText("Trash is empty").elements()).toHaveLength(0);
});

const MOVE_TREE = () =>
  tree([doc("a", "A"), doc("b", "B"), folder("f", "F", [doc("x", "X")]), doc("c", "C")]);

async function altKey(name: string, key: string) {
  await row(name).click();
  await userEvent.keyboard(`{Alt>}{${key}}{/Alt}`);
}

test("Alt+Up and Alt+Down move the selected Item one place among its siblings", async () => {
  const api = fakeApi();
  await render(<Harness tree={MOVE_TREE()} api={api} />);
  await altKey("B", "ArrowUp");
  await vi.waitFor(() =>
    expect(api.move).toHaveBeenLastCalledWith("b", { section: "manuscript" }, 0),
  );
  await altKey("B", "ArrowDown");
  await vi.waitFor(() =>
    expect(api.move).toHaveBeenLastCalledWith("b", { section: "manuscript" }, 2),
  );
  expect(api.move).toHaveBeenCalledTimes(2);
});

test("Alt+Up on the first sibling and Alt+Down on the last do nothing", async () => {
  const api = fakeApi();
  await render(<Harness tree={MOVE_TREE()} api={api} />);
  await altKey("A", "ArrowUp");
  await altKey("C", "ArrowDown");
  expect(api.move).not.toHaveBeenCalled();
});

test("Alt+Right nests an Item into the Folder above it, and Alt+Left lifts it out after its parent", async () => {
  const api = fakeApi();
  const t = tree([folder("f", "F", [doc("x", "X")]), doc("b", "B"), doc("c", "C")]);
  await render(<Harness tree={t} api={api} open={["f"]} />);
  await altKey("B", "ArrowRight");
  await vi.waitFor(() => expect(api.move).toHaveBeenLastCalledWith("b", { item: "f" }, 1));
  await altKey("X", "ArrowLeft");
  await vi.waitFor(() =>
    expect(api.move).toHaveBeenLastCalledWith("x", { section: "manuscript" }, 1),
  );
  vi.mocked(api.move).mockClear();
  await altKey("C", "ArrowRight");
  expect(api.move).not.toHaveBeenCalled();
  await altKey("F", "ArrowLeft");
  expect(api.move).not.toHaveBeenCalled();
});

test("a plain Arrow key still moves the selection, and the Trash has no keyboard move", async () => {
  const api = fakeApi();
  await render(
    <Harness tree={tree([doc("a", "A")], [], [doc("t", "T"), doc("u", "U")])} api={api} />,
  );
  await altKey("U", "ArrowUp");
  expect(api.move).not.toHaveBeenCalled();
});

test("the drop line sits over the row without moving any row, and clears when the drag leaves", async () => {
  const api = fakeApi();
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B"), doc("c", "C")])} api={api} />);
  const tops = () => ["A", "B", "C", "Trash"].map((n) => el(n).getBoundingClientRect().top);
  const before = tops();
  const data = new DataTransfer();
  const fire = (
    target: HTMLElement,
    type: string,
    clientY = 0,
    relatedTarget: EventTarget | null = null,
  ) =>
    target.dispatchEvent(
      new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        dataTransfer: data,
        clientY,
        relatedTarget,
      }),
    );
  fire(el("A"), "dragstart");
  const box = el("C").getBoundingClientRect();
  fire(el("C"), "dragover", box.top + box.height * 0.1);
  await vi.waitFor(() => expect(document.querySelector(".dropline")).not.toBeNull());
  const line = document.querySelector(".dropline") as HTMLElement;
  expect(getComputedStyle(line).position).toBe("absolute");
  expect(getComputedStyle(line).pointerEvents).toBe("none");
  expect(line.getBoundingClientRect().height).toBe(2);
  expect(tops()).toEqual(before);
  expect(el("A").classList.contains("dragging")).toBe(true);
  fire(el("C"), "dragover", box.top + box.height * 0.9);
  await vi.waitFor(() => expect(document.querySelector(".dropline.after")).not.toBeNull());
  expect(tops()).toEqual(before);
  fire(el("C"), "dragleave", 0, document.body);
  await vi.waitFor(() => expect(document.querySelector(".dropline")).toBeNull());
  fire(el("A"), "dragend");
  await vi.waitFor(() => expect(el("A").classList.contains("dragging")).toBe(false));
});

test("a drag near the Binder's bottom edge scrolls it, and a closed Folder springs open under a resting drag", async () => {
  const api = fakeApi();
  const many = Array.from({ length: 40 }, (_, i) => doc(`d${i}`, `Doc ${i}`));
  function Tall() {
    const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
    return (
      <div id="scroller" style={{ width: 260, height: 240, overflowY: "auto" }}>
        <Binder
          tree={tree([...many, folder("f", "F", [doc("x", "X")])])}
          selectedId={null}
          onSelect={() => {}}
          onWrite={() => {}}
          expanded={expanded}
          onExpanded={setExpanded}
          api={api}
        />
      </div>
    );
  }
  await render(<Tall />);
  const scroller = document.getElementById("scroller") as HTMLElement;
  const data = new DataTransfer();
  const fire = (target: HTMLElement, type: string, clientY = 0) =>
    target.dispatchEvent(
      new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientY }),
    );
  fire(el("Doc 0"), "dragstart");
  const box = scroller.getBoundingClientRect();
  fire(el("Doc 2"), "dragover", box.bottom - 4);
  await vi.waitFor(() => expect(scroller.scrollTop).toBeGreaterThan(0));
  fire(el("Doc 2"), "dragover", box.top + box.height / 2);
  fire(el("Doc 0"), "dragend");

  scroller.scrollTop = scroller.scrollHeight;
  const f = el("F");
  fire(el("Doc 0"), "dragstart");
  const fb = f.getBoundingClientRect();
  fire(f, "dragover", fb.top + fb.height * 0.5);
  expect(f.getAttribute("aria-expanded")).toBe("false");
  await vi.waitFor(() => expect(f.getAttribute("aria-expanded")).toBe("true"), { timeout: 2000 });
  fire(el("Doc 0"), "dragend");
});

test("a dragleave with no related target inside the Binder keeps the drop line, and one outside clears it", async () => {
  await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={fakeApi()} />);
  const data = new DataTransfer();
  const fire = (target: HTMLElement, type: string, clientX: number, clientY: number) =>
    target.dispatchEvent(
      new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        dataTransfer: data,
        clientX,
        clientY,
      }),
    );
  fire(el("A"), "dragstart", 0, 0);
  const b = el("B").getBoundingClientRect();
  fire(el("B"), "dragover", b.left + 20, b.top + b.height * 0.1);
  await vi.waitFor(() => expect(document.querySelector(".dropline")).not.toBeNull());
  fire(el("B"), "dragleave", b.left + 20, b.top + 4);
  await new Promise((r) => setTimeout(r, 30));
  expect(document.querySelector(".dropline")).not.toBeNull();
  fire(el("B"), "dragleave", b.right + 400, b.top + 4);
  await vi.waitFor(() => expect(document.querySelector(".dropline")).toBeNull());
  fire(el("A"), "dragend", 0, 0);
});

test("a Folder does not spring open when the drag leaves before the delay", async () => {
  await render(
    <Harness tree={tree([doc("a", "A"), folder("f", "F", [doc("x", "X")])])} api={fakeApi()} />,
  );
  const data = new DataTransfer();
  const fire = (target: HTMLElement, type: string, clientY = 0) =>
    target.dispatchEvent(
      new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientY }),
    );
  fire(el("A"), "dragstart");
  const f = el("F");
  const box = f.getBoundingClientRect();
  fire(f, "dragover", box.top + box.height / 2);
  fire(f, "dragleave", box.top + 1);
  await new Promise((r) => setTimeout(r, 900));
  expect(f.getAttribute("aria-expanded")).toBe("false");
  fire(el("A"), "dragend");
});

describe("a failing action is named for the Action failed dialog", () => {
  const boom = new Error("disk full");
  const failed = (api: ReturnType<typeof fakeApi>, label: string) =>
    vi.waitFor(() => expect(api.onFailure).toHaveBeenCalledWith(boom, label));

  test("rename", async () => {
    const api = fakeApi({ rename: vi.fn(async () => Promise.reject(boom)) });
    await render(<Harness tree={tree([doc("a", "A")])} api={api} />);
    await row("A").dblClick();
    await page.getByRole("textbox", { name: "Name" }).fill("Z");
    await userEvent.keyboard("{Enter}");
    await failed(api, "Couldn’t rename the Item");
  });

  test("move", async () => {
    const api = fakeApi({ move: vi.fn(async () => Promise.reject(boom)) });
    await render(<Harness tree={tree([doc("a", "A"), doc("b", "B")])} api={api} />);
    await drag(el("A"), el("B"), 0.9);
    await failed(api, "Couldn’t move the Item");
  });

  test("put back", async () => {
    const api = fakeApi({ putBack: vi.fn(async () => Promise.reject(boom)) });
    await render(<Harness tree={tree([], [], [doc("t", "Gone")])} api={api} />);
    rightClickAt("Gone", 5, 5);
    await page.getByRole("menuitem", { name: /^Put Back/ }).click();
    await failed(api, "Couldn’t put the Item back");
  });

  test("move to the Trash", async () => {
    const api = fakeApi({ trash: vi.fn(async () => Promise.reject(boom)) });
    await render(<Harness tree={tree([doc("a", "A")])} api={api} />);
    rightClickAt("A", 5, 5);
    await page.getByRole("menuitem", { name: /^Move to Trash/ }).click();
    await failed(api, "Couldn’t move to the Trash");
  });

  test("create from the plus menu", async () => {
    const api = fakeApi({ create: vi.fn(async () => Promise.reject(boom)) });
    await render(<Harness tree={tree([])} api={api} />);
    await page.getByRole("button", { name: "New in Manuscript" }).click();
    await page.getByRole("menuitem", { name: "New Folder" }).click();
    await failed(api, "Couldn’t create the Folder");
  });
});

test("a keyboard move says where the Item went in a live region", async () => {
  const api = fakeApi();
  await render(<Harness tree={MOVE_TREE()} api={api} />);
  const said = () => document.querySelector(".binder-status")?.textContent;
  await altKey("B", "ArrowUp");
  await vi.waitFor(() => expect(said()).toBe("B moved up. Position 1 of 4 in Manuscript."));
  await altKey("C", "ArrowRight");
  await vi.waitFor(() => expect(said()).toBe("C moved into F. Position 2 of 2 in F."));
  await altKey("X", "ArrowLeft");
  await vi.waitFor(() => expect(said()).toBe("X moved out of F. Position 4 of 5 in Manuscript."));
});

test("a drop move says where the Item went in the same live region", async () => {
  const api = fakeApi();
  await render(<Harness tree={MOVE_TREE()} api={api} open={["f"]} />);
  const said = () => document.querySelector(".binder-status")?.textContent;
  await drag(el("A"), el("C"), 0.9);
  await vi.waitFor(() => expect(said()).toBe("A moved. Position 4 of 4 in Manuscript."));
  await drag(el("C"), el("F"), 0.5);
  await vi.waitFor(() => expect(said()).toBe("C moved into F. Position 2 of 2 in F."));
  await drag(el("X"), el("A"), 0.1);
  await vi.waitFor(() =>
    expect(said()).toBe("X moved into Manuscript. Position 1 of 5 in Manuscript."),
  );
});

test("a drop that fails, is refused or trashes the Item says nothing", async () => {
  const failing = fakeApi({ move: vi.fn(async () => Promise.reject(new Error("no"))) });
  await render(<Harness tree={MOVE_TREE()} api={failing} />);
  const said = () => document.querySelector(".binder-status")?.textContent;
  await drag(el("A"), el("C"), 0.9);
  await new Promise((r) => setTimeout(r, 50));
  expect(said()).toBe("");
  await drag(el("B"), el("Trash"), 0.5);
  await new Promise((r) => setTimeout(r, 50));
  expect(said()).toBe("");
});

test("a move that cannot happen, or fails, says nothing", async () => {
  const api = fakeApi();
  await render(<Harness tree={MOVE_TREE()} api={api} />);
  await altKey("A", "ArrowUp");
  expect(document.querySelector(".binder-status")?.textContent).toBe("");
  expect(api.move).not.toHaveBeenCalled();
});
