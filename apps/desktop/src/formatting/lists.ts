import { EditorSelection, type EditorState } from "@codemirror/state";
import { targetLines } from "./blocks";
import {
  apply,
  type Change,
  type Command,
  inProtected,
  type Parsed,
  parseLine,
  treeOf,
} from "./core";

type Item = { line: { from: number; text: string }; p: Parsed };

function items(lines: { from: number; to: number; text: string }[]): Item[] {
  return lines.map((line) => ({ line, p: parseLine(line.text) }));
}

/** Where a numbered run that starts above the first line would continue: the item above it, same indent. */
function numberAbove(state: EditorState, first: Item): number {
  const n = state.doc.lineAt(first.line.from).number;
  if (n <= 1) return 0;
  const above = parseLine(state.doc.line(n - 1).text);
  return above.kind === "number" && above.indent === first.p.indent && above.quote === first.p.quote
    ? above.num
    : 0;
}

/**
 * Turns the selected lines into a bullet list or a numbered list, or takes the markers off when every line
 * already has that kind. Lines keep their indent and quote. Numbers already written are never changed.
 */
function toggleList(kind: "bullet" | "number"): Command {
  return (target) => {
    const { state } = target;
    const tree = treeOf(state);
    const all = items(targetLines(state, tree));
    if (all.length === 0) return false;
    const texty = all.filter(({ p }) => p.rest.trim() !== "" || p.kind !== "plain");
    const subject = texty.length > 0 ? texty : all;
    const remove = subject.length > 0 && subject.every(({ p }) => p.kind === kind);
    const changes: Change[] = [];
    let counter = numberAbove(state, subject[0] as Item);
    for (const { line, p } of subject) {
      const start = line.from + p.quote.length;
      const markerFrom = start + p.indent.length;
      const markerTo = markerFrom + p.marker.length;
      if (remove) {
        changes.push({ from: markerFrom, to: markerTo, insert: "" });
        continue;
      }
      if (p.kind === "number") counter = p.num;
      if (p.kind === kind) continue;
      if (kind === "bullet") {
        changes.push({ from: markerFrom, to: markerTo, insert: "- " });
      } else {
        counter += 1;
        changes.push({ from: markerFrom, to: markerTo, insert: `${counter}. ` });
      }
    }
    return apply(target, changes);
  };
}

export const toggleBulletList: Command = toggleList("bullet");
export const toggleNumberedList: Command = toggleList("number");

function isListMarker(p: Parsed): boolean {
  return p.kind === "bullet" || p.kind === "number";
}

/**
 * Enter at the end of text in a list item starts the next item with the same marker, and Enter on an item with
 * no text ends the list. A numbered item continues with the next number; nothing after it is renumbered.
 */
export const continueList: Command = (target) => {
  const { state } = target;
  const sel = state.selection;
  if (sel.ranges.length !== 1 || !sel.main.empty) return false;
  const pos = sel.main.head;
  const line = state.doc.lineAt(pos);
  if (inProtected(treeOf(state), line.from)) return false;
  const p = parseLine(line.text);
  if (!isListMarker(p)) return false;
  const textFrom = line.from + p.quote.length + p.indent.length + p.marker.length;
  if (pos < textFrom) return false;
  if (p.rest.trim() === "" && pos >= textFrom + p.task.length) {
    const from = line.from + p.quote.length;
    target.dispatch(
      state.update({
        changes: { from, to: line.to, insert: "" },
        selection: EditorSelection.cursor(from),
        scrollIntoView: true,
        userEvent: "input.format",
      }),
    );
    return true;
  }
  const marker =
    p.kind === "number" ? p.marker.replace(/\d+/, String(p.num + 1)) : p.marker;
  const box = p.task ? "[ ] " : "";
  const insert = `\n${p.quote}${p.indent}${marker}${box}`;
  target.dispatch(
    state.update({
      changes: { from: pos, insert },
      selection: EditorSelection.cursor(pos + insert.length),
      scrollIntoView: true,
      userEvent: "input",
    }),
  );
  return true;
};

const INDENTED_LIST = /^(?:[ ]{0,3}>[ ]?)*([ \t]+)(?:[-*+]|\d{1,9}[.)])[ \t]/;

/** The indent the Document already uses: the white space before the first indented list item, else a tab. */
export function listIndent(state: EditorState): string {
  const tree = treeOf(state);
  for (let n = 1; n <= state.doc.lines; n++) {
    const line = state.doc.line(n);
    const m = INDENTED_LIST.exec(line.text);
    if (m && !inProtected(tree, line.from)) return m[1] as string;
  }
  return "\t";
}

function shift(direction: 1 | -1): Command {
  return (target) => {
    const { state } = target;
    const tree = treeOf(state);
    const rows = items(targetLines(state, tree)).filter(({ p }) => isListMarker(p));
    if (rows.length === 0) return false;
    const unit = listIndent(state);
    const changes: Change[] = [];
    for (const { line, p } of rows) {
      const start = line.from + p.quote.length;
      if (direction === 1) {
        changes.push({ from: start, to: start, insert: unit });
        continue;
      }
      if (p.indent === "") continue;
      const n = p.indent.startsWith(unit)
        ? unit.length
        : p.indent.startsWith("\t")
          ? 1
          : Math.min(p.indent.length, unit === "\t" ? 4 : unit.length);
      changes.push({ from: start, to: start + n, insert: "" });
    }
    return apply(target, changes);
  };
}

/** Tab on a list item indents it by the Document's own indent, a tab when it has none. */
export const indentListItem: Command = shift(1);
/** Shift-Tab on a list item takes one indent off. */
export const outdentListItem: Command = shift(-1);
