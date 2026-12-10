import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { expect, test } from "vitest";
import { frontmatterField } from "./frontmatter";
import { livePreview } from "./index";

function mount(text: string, anchor: number): EditorView {
  const parent = document.createElement("div");
  document.body.append(parent);
  return new EditorView({
    parent,
    state: EditorState.create({ doc: text, selection: { anchor }, extensions: [livePreview()] }),
  });
}

const TEXT = "---\ntitle: x\n---\nbody";

test("frontmatter collapses to the Properties pill while the cursor is outside it", () => {
  const view = mount(TEXT, TEXT.length);
  expect(view.dom.querySelectorAll(".lp-pill")).toHaveLength(1);
  expect(view.dom.textContent).not.toContain("title: x");
  expect(view.state.doc.toString()).toBe(TEXT);
  view.destroy();
});

test("the cursor at the very start does not open it; a head inside does, as a source panel", () => {
  const start = mount(TEXT, 0);
  expect(start.dom.textContent).not.toContain("title: x");
  start.destroy();
  const inside = mount(TEXT, 6);
  expect(inside.dom.textContent).toContain("title: x");
  expect(inside.dom.querySelectorAll(".lp-yaml")).toHaveLength(3);
  expect(inside.dom.querySelectorAll(".lp-pill")).toHaveLength(1);
  inside.destroy();
});

test("clicking the pill moves the cursor into the YAML and shows it as source", () => {
  const view = mount(TEXT, TEXT.length);
  const pill = view.dom.querySelector(".lp-pill") as HTMLElement;
  pill.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
  expect(view.state.selection.main.head).toBe(4);
  expect(view.dom.textContent).toContain("title: x");
  expect(view.state.doc.toString()).toBe(TEXT);
  expect(frontmatterField).toBeDefined();
  view.destroy();
});

test("an unclosed frontmatter is not a pill", () => {
  const view = mount("---\ntitle: x\nbody", 0);
  expect(view.dom.querySelectorAll(".lp-pill")).toHaveLength(0);
  view.destroy();
});
