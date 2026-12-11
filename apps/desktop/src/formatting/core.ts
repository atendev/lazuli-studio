import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import type { EditorState, Transaction } from "@codemirror/state";
import type { SyntaxNode, Tree } from "@lezer/common";

/** What a command needs: the state and a way to dispatch. An `EditorView` fits. */
export type Target = { state: EditorState; dispatch: (tr: Transaction) => void };
export type Command = (target: Target) => boolean;

export type Change = { from: number; to: number; insert: string };

/** The finished parse tree, or the current one when the Document is too long to finish in time. */
export function treeOf(state: EditorState): Tree {
  return ensureSyntaxTree(state, state.doc.length, 200) ?? syntaxTree(state);
}

/** Blocks whose text no formatting command may touch: code, math, HTML, tables and frontmatter. */
const PROTECTED = new Set([
  "FencedCode",
  "CodeBlock",
  "Frontmatter",
  "MathBlock",
  "AnnotationBlock",
  "HTMLBlock",
  "CommentBlock",
  "ProcessingInstructionBlock",
  "Table",
]);

export function inProtected(tree: Tree, pos: number): boolean {
  for (let n: SyntaxNode | null = tree.resolveInner(pos, 1); n; n = n.parent) {
    if (PROTECTED.has(n.name)) return true;
  }
  return false;
}

/** The nearest ancestor of `pos` (entering on its right) whose name is in `names`. */
export function ancestor(tree: Tree, pos: number, names: ReadonlySet<string>): SyntaxNode | null {
  for (let n: SyntaxNode | null = tree.resolveInner(pos, 1); n; n = n.parent) {
    if (names.has(n.name)) return n;
  }
  return null;
}

export function sortChanges(changes: Change[]): Change[] {
  return [...changes].sort((a, b) => a.from - b.from || a.to - b.to);
}

export const BLANK = /^\s*$/;
const QUOTE = "((?:[ ]{0,3}>[ ]?)*)";
const LINE = new RegExp(
  `^${QUOTE}([ \\t]*)(?:(#{1,6})(?:[ \\t]+|$)|([-*+])(?:[ \\t]+|$)|(\\d{1,9})([.)])(?:[ \\t]+|$))?(.*)$`,
);
const THEMATIC = /^[ ]{0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const TASK = /^\[[ xX]\](?:[ \t]+|$)/;

export type Kind = "plain" | "heading" | "bullet" | "number";

/** One line split into its block prefix and text. `quote + indent + marker + rest` is the line again. */
export type Parsed = {
  kind: Kind;
  /** The `> ` prefixes, as written. */
  quote: string;
  indent: string;
  /** The heading hashes, list marker or number with its trailing space, as written. */
  marker: string;
  /** A task box after a list marker, with its trailing space. */
  task: string;
  rest: string;
  level: number;
  /** The number of a numbered item. */
  num: number;
  /** `.` or `)` of a numbered item. */
  delim: string;
};

export function parseLine(text: string): Parsed {
  const m = LINE.exec(text);
  const quote = m?.[1] ?? "";
  const indent = m?.[2] ?? "";
  const out: Parsed = {
    kind: "plain",
    quote,
    indent,
    marker: "",
    task: "",
    rest: m?.[7] ?? text,
    level: 0,
    num: 0,
    delim: "",
  };
  if (THEMATIC.test(text.slice(quote.length))) {
    out.rest = text.slice(quote.length + indent.length);
    return out;
  }
  if (!m) return out;
  const after = text.slice(quote.length + indent.length);
  if (m[3]) {
    out.kind = "heading";
    out.level = m[3].length;
    out.marker = after.slice(0, after.length - (m[7] ?? "").length);
  } else if (m[4] || m[5]) {
    out.kind = m[4] ? "bullet" : "number";
    out.marker = after.slice(0, after.length - (m[7] ?? "").length);
    if (m[5]) {
      out.num = Number(m[5]);
      out.delim = m[6] ?? ".";
    }
    const task = TASK.exec(out.rest);
    if (task) {
      out.task = task[0];
      out.rest = out.rest.slice(task[0].length);
    }
  }
  return out;
}

export type DocLine = { from: number; to: number; text: string; number: number };

/**
 * The lines the ranges touch, once each. A range that ends at the start of a later line leaves that line out,
 * so a selection made by dragging down a whole line does not reach the next one.
 */
export function selectedLines(state: EditorState): DocLine[] {
  const seen = new Set<number>();
  const out: DocLine[] = [];
  for (const r of state.selection.ranges) {
    const first = state.doc.lineAt(r.from);
    let last = state.doc.lineAt(r.to);
    if (!r.empty && last.number > first.number && r.to === last.from)
      last = state.doc.line(last.number - 1);
    for (let n = first.number; n <= last.number; n++) {
      if (seen.has(n)) continue;
      seen.add(n);
      const l = state.doc.line(n);
      out.push({ from: l.from, to: l.to, text: l.text, number: n });
    }
  }
  return out;
}

/** True when any range spans more than one line or selects text. */
export function isMultiLine(state: EditorState): boolean {
  return state.selection.ranges.some(
    (r) => !r.empty || state.doc.lineAt(r.from).number !== state.doc.lineAt(r.to).number,
  );
}

/** Applies `changes` and maps the selection through them, a caret moving past text inserted at it. */
export function apply(
  target: Target,
  changes: Change[],
  extra: { userEvent?: string } = {},
): boolean {
  if (changes.length === 0) return false;
  const { state } = target;
  const set = state.changes(sortChanges(changes));
  target.dispatch(
    state.update({
      changes: set,
      selection: state.selection.map(set, 1),
      scrollIntoView: true,
      userEvent: extra.userEvent ?? "input.format",
    }),
  );
  return true;
}
