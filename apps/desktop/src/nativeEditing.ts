import {
  defaultKeymap,
  deleteCharBackward,
  deleteCharForward,
  insertNewlineAndIndent,
} from "@codemirror/commands";
import type { EditorState } from "@codemirror/state";
import type { KeyBinding } from "@codemirror/view";

/**
 * WebKit drops the spellcheck marks on a line when CodeMirror rewrites its text. Typed letters are made
 * by the browser, so they keep the marks; Backspace, Delete and Enter used to be made by CodeMirror and
 * cleared them. These commands step aside, return false and leave the key to the browser, whenever the
 * browser's own edit is the same edit CodeMirror would make. CodeMirror still reads the change back.
 */

/** A lone caret on a line, with nothing selected. Anything else is CodeMirror's edit. */
function caret(state: EditorState): number | null {
  const { ranges } = state.selection;
  return ranges.length === 1 && ranges[0]?.empty ? ranges[0].head : null;
}

/** Backspace in the middle of a line, past the leading whitespace where it removes a whole indent step. */
export function browserBackspace(state: EditorState): boolean {
  const pos = caret(state);
  if (pos === null) return false;
  const line = state.doc.lineAt(pos);
  if (pos === line.from) return false;
  return /\S/.test(line.text.slice(0, pos - line.from));
}

/** Delete in the middle of a line. At the end of a line it joins two lines, which CodeMirror does. */
export function browserDelete(state: EditorState): boolean {
  const pos = caret(state);
  if (pos === null) return false;
  return pos < state.doc.lineAt(pos).to;
}

/**
 * Enter before the end of a line with no indent. At the end of a line WebKitGTK's own Enter inserts two line
 * breaks, and on an indented line CodeMirror's indent rules apply (code blocks, nested quotes), which the
 * browser does not have.
 */
export function browserEnter(state: EditorState): boolean {
  const pos = caret(state);
  if (pos === null) return false;
  const line = state.doc.lineAt(pos);
  return pos < line.to && !/^\s/.test(line.text);
}

function unless<T extends { state: EditorState }>(
  browser: (state: EditorState) => boolean,
  own: (target: T) => boolean,
): (target: T) => boolean {
  return (target) => (browser(target.state) ? false : own(target));
}

const backspace = unless(browserBackspace, deleteCharBackward);
const del = unless(browserDelete, deleteCharForward);
const enter = unless(browserEnter, insertNewlineAndIndent);

/** The default keymap, with Backspace, Delete and Enter left to the browser where it can edit as well. */
export function editingKeymap(): readonly KeyBinding[] {
  return defaultKeymap.map((binding) => {
    if (binding.key === "Backspace") return { ...binding, run: backspace, shift: backspace };
    if (binding.key === "Delete") return { ...binding, run: del };
    if (binding.key === "Enter") return { ...binding, run: enter };
    return binding;
  });
}
