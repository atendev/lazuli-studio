import { EditorSelection, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, test } from "vitest";
import { imeUndo } from "./imeUndo";

let view: EditorView;
afterEach(() => view.destroy());

function open(doc: string, head = doc.length) {
  view = new EditorView({
    parent: document.body,
    state: EditorState.create({
      doc,
      selection: EditorSelection.cursor(head),
      extensions: imeUndo(),
    }),
  });
}

const send = (event: Event) => view.contentDOM.dispatchEvent(event);
const key = (type: "keydown" | "keyup", name: string) =>
  send(new KeyboardEvent(type, { key: name }));
const commit = (data: string) => send(new CompositionEvent("compositionend", { data }));

/** The page events of a composition that starts, up to just before the insert. */
function compose(data: string) {
  send(new CompositionEvent("compositionstart", { data: "" }));
  send(new CompositionEvent("compositionupdate", { data }));
}

function undoChord(data: string) {
  key("keydown", "Control");
  key("keydown", "Unidentified");
  compose(data);
}

describe("Mozc's Ctrl+Backspace after a commit", () => {
  test.each([
    ["plain text", "日本語‸"],
    ["bold", "a **日本語‸** b"],
    ["a heading", "## Title 日本語‸"],
  ])("removes the committed copy in %s", (_, marked) => {
    const head = marked.indexOf("‸");
    open(marked.replace("‸", ""), head);
    commit("日本語");
    undoChord("日本語");
    expect(view.state.doc.toString()).toBe(marked.replace("日本語‸", ""));
  });

  test("removes the copy when an empty compositionend comes during the chord", () => {
    open("日本語");
    commit("日本語");
    key("keydown", "Control");
    key("keydown", "Unidentified");
    commit("");
    key("keydown", "Unidentified");
    compose("日本語");
    expect(view.state.doc.toString()).toBe("");
  });

  test("keeps both when the same word is typed twice", () => {
    open("日本語");
    commit("日本語");
    compose("日本語");
    view.dispatch(view.state.replaceSelection("日本語"));
    expect(view.state.doc.toString()).toBe("日本語日本語");
  });

  test("keeps the text when Control was released before the composition", () => {
    open("あ");
    commit("あ");
    key("keydown", "Control");
    key("keyup", "Control");
    compose("あ");
    expect(view.state.doc.toString()).toBe("あ");
  });

  test("sees Control released while the reopened word is composing", async () => {
    open("あ");
    commit("あ");
    undoChord("あ");
    // The input method edits the line itself, and only that makes CodeMirror count as composing.
    view.contentDOM.querySelector(".cm-line")?.replaceChildren("あ");
    await expect.poll(() => view.composing).toBe(true);
    key("keyup", "Control");
    commit("あ");
    view.dispatch({ selection: EditorSelection.cursor(view.state.doc.length) });
    compose("あ");
    expect(view.state.doc.toString()).toBe("あ");
  });

  test("keeps the text when another key came after the commit", () => {
    open("日本語");
    commit("日本語");
    key("keydown", "ArrowLeft");
    undoChord("日本語");
    expect(view.state.doc.toString()).toBe("日本語");
  });

  describe("where the webview carries out the input method's delete", () => {
    const hostDeletes = (how: "event" | "text") => {
      open("日本語日本語");
      commit("日本語");
      key("keydown", "Control");
      key("keydown", "Unidentified");
      if (how === "event")
        send(new InputEvent("beforeinput", { inputType: "deleteContentBackward" }));
      else view.dispatch({ changes: { from: 3, to: 6 } });
      compose("日本語");
    };

    test("keeps the text when the delete shows only as a delete beforeinput", () => {
      hostDeletes("event");
      expect(view.state.doc.toString()).toBe("日本語日本語");
    });

    test("keeps one copy when the delete shows only as shorter text", () => {
      hostDeletes("text");
      expect(view.state.doc.toString()).toBe("日本語");
    });

    test("keeps one copy when the DOM was shortened before CodeMirror read it", async () => {
      open("日本語日本語");
      commit("日本語");
      key("keydown", "Control");
      key("keydown", "Unidentified");
      view.contentDOM.querySelector(".cm-line")?.replaceChildren("日本語");
      compose("日本語");
      expect(view.state.doc.toString()).toBe("日本語日本語");
      await expect.poll(() => view.state.doc.toString()).toBe("日本語");
    });

    test("still removes the old copy on the next chord", () => {
      hostDeletes("text");
      commit("日本語");
      undoChord("日本語");
      expect(view.state.doc.toString()).toBe("");
    });
  });

  test("keeps the text when the composition is another word", () => {
    open("日本語");
    commit("日本語");
    undoChord("にほん");
    expect(view.state.doc.toString()).toBe("日本語");
  });
});
