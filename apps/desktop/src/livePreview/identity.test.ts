import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { expect, test } from "vitest";
import { randomMarkdown, rng } from "../test-support/livePreview";
import { livePreview } from "./index";

/** The core hands the editor text with `\n` line endings only (the encoding envelope keeps the rest). */
function asEditorText(text: string): string {
  return text.replace(/\r\n?|\u2028/g, "\n");
}

function mount(text: string): EditorView {
  const parent = document.createElement("div");
  document.body.append(parent);
  return new EditorView({
    parent,
    state: EditorState.create({ doc: text, extensions: livePreview() }),
  });
}

test("opening any text in the editor and reading it back returns the same string", () => {
  const next = rng(18);
  for (let i = 0; i < 300; i++) {
    const text = asEditorText(randomMarkdown(next, 1 + Math.floor(next() * 80)));
    const view = mount(text);
    expect(view.state.doc.toString()).toBe(text);
    view.destroy();
  }
});

test("moving the cursor and the selection never changes the text", () => {
  const next = rng(1810);
  for (let i = 0; i < 100; i++) {
    const text = asEditorText(randomMarkdown(next, 1 + Math.floor(next() * 80)));
    const view = mount(text);
    for (let step = 0; step < 12; step++) {
      const anchor = Math.floor(next() * (text.length + 1));
      const head = next() < 0.5 ? anchor : Math.floor(next() * (text.length + 1));
      view.dispatch({ selection: { anchor, head } });
      view.requestMeasure();
    }
    expect(view.state.doc.toString()).toBe(text);
    view.destroy();
  }
});

test("a replaced marker never leaves the text: typing and undoing returns the original", () => {
  const text = "# Title\n\n**bold** and *italic* and `code`\n\n> quote\n\n- item\n";
  const view = mount(text);
  view.dispatch({ changes: { from: 2, insert: "x" }, selection: { anchor: 3 } });
  expect(view.state.doc.toString()).toContain("# xTitle");
  view.dispatch({ changes: { from: 2, to: 3 } });
  expect(view.state.doc.toString()).toBe(text);
  view.destroy();
});
