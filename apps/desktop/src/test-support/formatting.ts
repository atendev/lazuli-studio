import { history } from "@codemirror/commands";
import { EditorSelection, EditorState, type SelectionRange } from "@codemirror/state";
import type { Command, Target } from "../formatting/core";
import { lazuliMarkdown } from "../livePreview/grammar";

/** A marked text: `«…»` is a selection, `‸` is a caret. Several of either make several ranges. */
export function fromMarked(marked: string): { doc: string; ranges: SelectionRange[] } {
  let doc = "";
  const ranges: SelectionRange[] = [];
  let open = -1;
  for (const ch of marked) {
    if (ch === "«") open = doc.length;
    else if (ch === "»") {
      ranges.push(EditorSelection.range(open, doc.length));
      open = -1;
    } else if (ch === "‸") ranges.push(EditorSelection.cursor(doc.length));
    else doc += ch;
  }
  return { doc, ranges };
}

export function toMarked(state: EditorState): string {
  const marks: { at: number; mark: string }[] = [];
  for (const r of state.selection.ranges) {
    if (r.empty) marks.push({ at: r.from, mark: "‸" });
    else {
      marks.push({ at: r.from, mark: "«" });
      marks.push({ at: r.to, mark: "»" });
    }
  }
  marks.sort((a, b) => a.at - b.at);
  let out = "";
  let last = 0;
  const text = state.doc.toString();
  for (const m of marks) {
    out += text.slice(last, m.at) + m.mark;
    last = m.at;
  }
  return out + text.slice(last);
}

export type Session = Target & { readonly state: EditorState; readonly marked: string };

/** An editor state on the app's Markdown grammar and with history, driven without a view. */
export function session(marked: string): Session {
  const { doc, ranges } = fromMarked(marked);
  let state = EditorState.create({
    doc,
    selection: ranges.length > 0 ? EditorSelection.create(ranges) : undefined,
    extensions: [lazuliMarkdown(), history(), EditorState.allowMultipleSelections.of(true)],
  });
  return {
    get state() {
      return state;
    },
    get marked() {
      return toMarked(state);
    },
    dispatch(tr) {
      state = tr.state;
    },
  };
}

/** Runs `command` on a marked text and returns the marked text after it. An unhandled command returns the text. */
export function run(command: Command, marked: string): string {
  const s = session(marked);
  command(s);
  return s.marked;
}
