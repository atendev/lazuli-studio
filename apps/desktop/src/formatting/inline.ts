import { EditorSelection, type EditorState } from "@codemirror/state";
import type { SyntaxNode, Tree } from "@lezer/common";
import { type Change, type Command, inProtected, sortChanges, treeOf } from "./core";

/** One inline mark: the text it writes and the parse node and delimiter node that read it back. */
export type MarkSpec = {
  open: string;
  close: string;
  node: string;
  markNode: string;
};

export const BOLD: MarkSpec = {
  open: "**",
  close: "**",
  node: "StrongEmphasis",
  markNode: "EmphasisMark",
};
export const ITALIC: MarkSpec = {
  open: "*",
  close: "*",
  node: "Emphasis",
  markNode: "EmphasisMark",
};
export const STRIKE: MarkSpec = {
  open: "~~",
  close: "~~",
  node: "Strikethrough",
  markNode: "StrikethroughMark",
};
export const UNDERLINE: MarkSpec = {
  open: "<u>",
  close: "</u>",
  node: "Underline",
  markNode: "UnderlineMark",
};
export const CODE: MarkSpec = { open: "`", close: "`", node: "InlineCode", markNode: "CodeMark" };
export const HIGHLIGHT: MarkSpec = {
  open: "==",
  close: "==",
  node: "Highlight",
  markNode: "HighlightMark",
};

/** The Palette emoji a coloured highlight carries after its opening `==`. */
const PALETTE = ["🔴", "🟠", "🟡", "🟢", "🔵", "🟣"];

/** Marks that Obsidian does not read inside `<u>…</u>`, so the underline is always the innermost mark. */
const INSIDE_UNDERLINE = new Set(["Emphasis", "StrongEmphasis", "Strikethrough", "Highlight"]);

// The first line prefix a mark must not wrap: quote marks, list markers, heading hashes.
const BLOCK_PREFIX =
  /^(?:[ ]{0,3}>[ ]?)*[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?|#{1,6}[ \t]+)?/;

type Span = { from: number; to: number };

/** The parts of a range one mark may wrap: one per line, without the block prefix or edge spaces. */
function segmentsOf(state: EditorState, tree: Tree, from: number, to: number): Span[] {
  const out: Span[] = [];
  for (let pos = from; pos <= to; ) {
    const line = state.doc.lineAt(pos);
    const prefix = BLOCK_PREFIX.exec(line.text)?.[0].length ?? 0;
    let a = Math.max(from, line.from + prefix);
    let b = Math.min(to, line.to);
    while (a < b && /\s/.test(state.doc.sliceString(a, a + 1))) a++;
    while (b > a && /\s/.test(state.doc.sliceString(b - 1, b))) b--;
    if (a < b && !inProtected(tree, a)) out.push({ from: a, to: b });
    pos = line.to + 1;
  }
  return out;
}

/** The node of `name` that holds `[from, to]`, found from the parse tree. */
function enclosing(tree: Tree, name: string, from: number, to: number): SyntaxNode | null {
  for (let n: SyntaxNode | null = tree.resolveInner(from, 1); n; n = n.parent) {
    if (n.name === name && n.from <= from && n.to >= to) return n;
  }
  return null;
}

/** A node of `name` with the caret strictly inside it. */
function around(tree: Tree, name: string, pos: number): SyntaxNode | null {
  const n = enclosing(tree, name, pos, pos);
  return n && n.from < pos && pos < n.to ? n : null;
}

/** The changes that delete a mark's delimiters, and the Palette emoji of a coloured highlight. */
function unmark(state: EditorState, node: SyntaxNode, spec: MarkSpec): Change[] {
  const out: Change[] = [];
  for (let c = node.firstChild; c; c = c.nextSibling) {
    if (c.name !== spec.markNode) continue;
    let to = c.to;
    if (spec === HIGHLIGHT && c.from === node.from) {
      const emoji = PALETTE.find((e) => state.doc.sliceString(to, to + e.length) === e);
      if (emoji) to += emoji.length;
    }
    out.push({ from: c.from, to, insert: "" });
  }
  return out;
}

/** The backtick run an inline code span needs so its text cannot end it early. */
function codeTicks(text: string): string {
  let longest = 0;
  for (const run of text.match(/`+/g) ?? []) longest = Math.max(longest, run.length);
  return "`".repeat(longest + 1);
}

/** Widens a span so a mark never cuts an underline in two, and wraps a whole underline it sits inside. */
function widenForUnderline(tree: Tree, span: Span): Span {
  let { from, to } = span;
  for (let again = true; again; ) {
    again = false;
    tree.iterate({
      from,
      to,
      enter(n) {
        if (n.name !== "Underline" || n.to <= from || n.from >= to) return;
        if (n.from < from) {
          from = n.from;
          again = true;
        }
        if (n.to > to) {
          to = n.to;
          again = true;
        }
      },
    });
  }
  return { from, to };
}

/** Narrows a span that is exactly one Markdown mark to the text inside it, so an underline lands inside. */
function narrowIntoMarks(tree: Tree, span: Span): Span {
  let { from, to } = span;
  for (let again = true; again; ) {
    again = false;
    for (let n: SyntaxNode | null = tree.resolveInner(from, 1); n; n = n.parent) {
      if (!INSIDE_UNDERLINE.has(n.name) || n.from !== from || n.to !== to) continue;
      const first = n.firstChild;
      const last = n.lastChild;
      if (first && last && first !== last && first.to <= last.from) {
        from = first.to;
        to = last.from;
        again = true;
      }
      break;
    }
  }
  return { from, to };
}

/**
 * Toggles inline marks on every range. With several `specs` (bold italic) the mark is removed when every
 * segment already holds all of them, and otherwise the missing ones are added.
 */
function toggle(specs: MarkSpec[], opts: { exit?: boolean } = {}): Command {
  return (target) => {
    const { state } = target;
    const tree = treeOf(state);
    const result = state.changeByRange((range) => {
      const segs = range.empty ? [] : segmentsOf(state, tree, range.from, range.to);
      if (segs.length === 0 && !range.empty) return { range };
      if (segs.length === 0) return caret(state, tree, specs, range.head, !!opts.exit);
      const held = segs.map((s) => specs.map((spec) => enclosing(tree, spec.node, s.from, s.to)));
      const everything = held.every((row) => row.every((n) => n));
      const changes: Change[] = [];
      if (everything) {
        specs.forEach((spec, i) => {
          const nodes = new Set(held.map((row) => row[i]));
          for (const n of nodes) if (n) changes.push(...unmark(state, n, spec));
        });
      } else {
        segs.forEach((seg, k) => {
          const row = held[k] ?? [];
          const missing = specs.filter((_, i) => !row[i]);
          if (missing.length === 0) return;
          addMark(state, tree, seg, missing, changes);
        });
      }
      const set = state.changes(sortChanges(changes));
      return {
        changes: set,
        range: EditorSelection.range(set.mapPos(range.from, 1), set.mapPos(range.to, -1)),
      };
    });
    if (result.changes.empty && result.selection?.eq(state.selection)) return false;
    target.dispatch(state.update(result, { scrollIntoView: true, userEvent: "input.format" }));
    return true;
  };
}

function addMark(
  state: EditorState,
  tree: Tree,
  seg: Span,
  missing: MarkSpec[],
  changes: Change[],
) {
  const isUnderline = missing.length === 1 && missing[0] === UNDERLINE;
  const wide = isUnderline ? narrowIntoMarks(tree, seg) : widenForUnderline(tree, seg);
  let open = missing.map((m) => m.open).join("");
  let close = missing
    .map((m) => m.close)
    .reverse()
    .join("");
  if (missing.length === 1 && missing[0] === CODE) {
    const text = state.doc.sliceString(wide.from, wide.to);
    open = close = codeTicks(text);
    if (text.startsWith("`")) open += " ";
    if (text.endsWith("`")) close = ` ${close}`;
  }
  changes.push({ from: wide.from, to: wide.from, insert: open });
  changes.push({ from: wide.to, to: wide.to, insert: close });
}

/** A caret with no text selected: add an empty pair, leave a mark the caret ends, or remove one it sits in. */
function caret(state: EditorState, tree: Tree, specs: MarkSpec[], pos: number, exit: boolean) {
  const none = { range: EditorSelection.cursor(pos) };
  if (inProtected(tree, pos)) return none;
  const open = specs.map((s) => s.open).join("");
  const close = specs
    .map((s) => s.close)
    .reverse()
    .join("");
  const flanked =
    state.doc.sliceString(pos - open.length, pos) === open &&
    state.doc.sliceString(pos, pos + close.length) === close;
  if (flanked) {
    return {
      changes: [
        { from: pos - open.length, to: pos, insert: "" },
        { from: pos, to: pos + close.length, insert: "" },
      ],
      range: EditorSelection.cursor(pos - open.length),
    };
  }
  const nodes = specs.map((s) => around(tree, s.node, pos));
  if (nodes.every((n) => n)) {
    const first = specs[0] as MarkSpec;
    const node = nodes[0] as SyntaxNode;
    const closing = node.lastChild;
    if (
      exit &&
      specs.length === 1 &&
      closing &&
      closing.name === first.markNode &&
      closing.from === pos
    ) {
      return { range: EditorSelection.cursor(closing.to) };
    }
    const changes: Change[] = [];
    specs.forEach((spec, i) => {
      changes.push(...unmark(state, nodes[i] as SyntaxNode, spec));
    });
    const set = state.changes(sortChanges(changes));
    return { changes: set, range: EditorSelection.cursor(set.mapPos(pos, -1)) };
  }
  return {
    changes: { from: pos, insert: open + close },
    range: EditorSelection.cursor(pos + open.length),
  };
}

export const toggleBold: Command = toggle([BOLD], { exit: true });
export const toggleItalic: Command = toggle([ITALIC], { exit: true });
export const toggleBoldItalic: Command = toggle([BOLD, ITALIC]);
export const toggleStrikethrough: Command = toggle([STRIKE], { exit: true });
export const toggleUnderline: Command = toggle([UNDERLINE], { exit: true });
export const toggleCode: Command = toggle([CODE], { exit: true });
export const toggleHighlight: Command = toggle([HIGHLIGHT], { exit: true });
