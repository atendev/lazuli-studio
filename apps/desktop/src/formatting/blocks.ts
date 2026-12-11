import { EditorSelection } from "@codemirror/state";
import type { SyntaxNode, Tree } from "@lezer/common";
import {
  apply,
  BLANK,
  type Change,
  type Command,
  type DocLine,
  inProtected,
  isMultiLine,
  parseLine,
  selectedLines,
  treeOf,
} from "./core";

/** A line that is the text line or the underline of a setext heading: the commands leave it as written. */
export function inSetext(tree: Tree, line: DocLine): boolean {
  for (let n: SyntaxNode | null = tree.resolveInner(line.from, 1); n; n = n.parent) {
    if (n.name.startsWith("SetextHeading")) return true;
  }
  return false;
}

/** The lines a block command works on: not in protected blocks, and not blank unless one caret sits on one. */
export function targetLines(
  state: Parameters<Command>[0]["state"],
  tree: Tree,
  opts: { setext?: boolean } = {},
): DocLine[] {
  const lines = selectedLines(state).filter(
    (l) => !inProtected(tree, l.from) && !(opts.setext !== false && inSetext(tree, l)),
  );
  return isMultiLine(state) ? lines.filter((l) => !BLANK.test(l.text)) : lines;
}

/**
 * Sets the heading level of the selected lines: 1 to 6 writes `#` marks, and the level the lines already
 * have takes them back to a paragraph. Level 0 turns headings into paragraphs and leaves other lines alone.
 */
export function setHeading(level: number): Command {
  return (target) => {
    const { state } = target;
    const tree = treeOf(state);
    const lines = targetLines(state, tree);
    if (lines.length === 0) return false;
    const parsed = lines.map((l) => parseLine(l.text));
    const toParagraph =
      level === 0 || parsed.every((p) => p.kind === "heading" && p.level === level);
    const changes: Change[] = [];
    lines.forEach((l, i) => {
      const p = parsed[i];
      if (!p) return;
      const start = l.from + p.quote.length;
      const end = start + p.indent.length + p.marker.length;
      if (toParagraph) {
        if (p.kind === "heading") changes.push({ from: start, to: end, insert: "" });
        return;
      }
      const marks = `${"#".repeat(level)} `;
      if (p.kind === "heading" && p.level === level) return;
      changes.push({ from: start, to: end, insert: marks });
    });
    return apply(target, changes);
  };
}

const QUOTE_ONE = /^[ ]{0,3}>[ ]?/;

/** Quotes the selected lines, or takes one quote level off when every line with text is already quoted. */
export const toggleQuote: Command = (target) => {
  const { state } = target;
  const tree = treeOf(state);
  const picked = selectedLines(state).filter((l) => !inProtected(tree, l.from));
  const single = state.selection.ranges.length === 1 && !isMultiLine(state);
  const lines = trimBlank(picked, single);
  const texty = lines.filter((l) => !BLANK.test(l.text));
  if (lines.length === 0) return false;
  const remove = texty.length > 0 && texty.every((l) => QUOTE_ONE.test(l.text));
  const changes: Change[] = [];
  for (const l of lines) {
    if (remove) {
      const m = QUOTE_ONE.exec(l.text);
      if (m) changes.push({ from: l.from, to: l.from + m[0].length, insert: "" });
    } else {
      const bare = l.text === "" && !single;
      changes.push({ from: l.from, to: l.from, insert: bare ? ">" : "> " });
    }
  }
  return apply(target, changes);
};

/** Drops blank lines at the ends of a selection, so a quote or list starts and ends on text. */
function trimBlank(lines: DocLine[], keepSingle: boolean): DocLine[] {
  if (keepSingle) return lines;
  let a = 0;
  let b = lines.length;
  while (a < b && BLANK.test((lines[a] as DocLine).text)) a++;
  while (b > a && BLANK.test((lines[b - 1] as DocLine).text)) b--;
  return lines.slice(a, b);
}

const THEMATIC_LINE = "* * *";

/**
 * Writes a scene break, `* * *` on a line of its own with a blank line each side, at the end of the main
 * selection. Text after the caret moves below the break. Nothing outside those blank lines changes.
 */
export const insertSceneBreak: Command = (target) => {
  const { state } = target;
  const tree = treeOf(state);
  const pos = state.selection.main.to;
  if (inProtected(tree, pos)) return false;
  const line = state.doc.lineAt(pos);
  const before = line.text.slice(0, pos - line.from);
  const after = line.text.slice(pos - line.from);
  const beforeBlank = BLANK.test(before);
  const afterBlank = BLANK.test(after);
  const prev = line.number > 1 ? state.doc.line(line.number - 1) : null;
  const next = line.number < state.doc.lines ? state.doc.line(line.number + 1) : null;
  const from = beforeBlank ? line.from : pos;
  const to = afterBlank ? line.to : pos;
  const head = beforeBlank ? (!prev || BLANK.test(prev.text) ? "" : "\n") : "\n\n";
  const tail = afterBlank ? (!next || BLANK.test(next.text) ? "" : "\n") : "\n\n";
  const insert = head + THEMATIC_LINE + tail;
  const caret = from + insert.length;
  target.dispatch(
    state.update({
      changes: { from, to, insert },
      selection: EditorSelection.cursor(caret),
      scrollIntoView: true,
      userEvent: "input.format",
    }),
  );
  return true;
};
