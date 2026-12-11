import { EditorSelection } from "@codemirror/state";
import type { SyntaxNode, Tree } from "@lezer/common";
import { type Command, inProtected, treeOf } from "./core";

function holding(tree: Tree, name: string, from: number, to: number): SyntaxNode | null {
  for (let n: SyntaxNode | null = tree.resolveInner(from, 1); n; n = n.parent) {
    if (n.name === name && n.from <= from && n.to >= to) return n;
  }
  return null;
}

const URL_ONLY = /^(?:https?:\/\/|www\.)\S+$/;

/** Trims white space off a range's ends, so a link never starts or ends on a space. */
function trimmed(text: (a: number, b: number) => string, from: number, to: number) {
  let a = from;
  let b = to;
  while (a < b && /\s/.test(text(a, a + 1))) a++;
  while (b > a && /\s/.test(text(b - 1, b))) b--;
  return { from: a, to: b };
}

/**
 * Wraps the selection as `[text](url)` with the caret in the address, or takes the link off a selection that
 * sits in one and keeps its text. A selected address becomes the address of an empty link. A selection with
 * brackets in it or a blank line is left alone.
 */
export const toggleLink: Command = (target) => {
  const { state } = target;
  const tree = treeOf(state);
  const result = state.changeByRange((range) => {
    const none = { range };
    if (inProtected(tree, range.from)) return none;
    const { from, to } = trimmed((a, b) => state.doc.sliceString(a, b), range.from, range.to);
    const link = holding(tree, "Link", from, to);
    const marks = link?.getChildren("LinkMark") ?? [];
    if (link && marks.length >= 4) {
      const open = marks[0] as SyntaxNode;
      const close = marks[1] as SyntaxNode;
      const label = state.doc.sliceString(open.to, close.from);
      const url = link.getChild("URL");
      const shown = label === "" && url ? state.doc.sliceString(url.from, url.to) : label;
      return {
        changes: { from: link.from, to: link.to, insert: shown },
        range: EditorSelection.range(link.from, link.from + shown.length),
      };
    }
    const text = state.doc.sliceString(from, to);
    if (/[[\]]|\n\s*\n/.test(text)) return none;
    if (from === to) {
      return {
        changes: { from, insert: "[]()" },
        range: EditorSelection.cursor(from + 1),
      };
    }
    if (URL_ONLY.test(text)) {
      return {
        changes: [
          { from, insert: "[](" },
          { from: to, insert: ")" },
        ],
        range: EditorSelection.cursor(from + 1),
      };
    }
    return {
      changes: [
        { from, insert: "[" },
        { from: to, insert: "]()" },
      ],
      range: EditorSelection.cursor(to + 3),
    };
  });
  if (result.changes.empty) return false;
  target.dispatch(state.update(result, { scrollIntoView: true, userEvent: "input.format" }));
  return true;
};

/**
 * Wraps the selection as a Document link, `[[text]]`, or unwraps one the selection sits in, keeping the text
 * shown (the display text when it has one). A selection with brackets or a line break in it is left alone.
 */
export const toggleDocumentLink: Command = (target) => {
  const { state } = target;
  const tree = treeOf(state);
  const result = state.changeByRange((range) => {
    const none = { range };
    if (inProtected(tree, range.from)) return none;
    const { from, to } = trimmed((a, b) => state.doc.sliceString(a, b), range.from, range.to);
    const link = holding(tree, "WikiLink", from, to);
    const marks = link?.getChildren("WikiMark") ?? [];
    if (link && marks.length === 2) {
      const inner = state.doc.sliceString(
        (marks[0] as SyntaxNode).to,
        (marks[1] as SyntaxNode).from,
      );
      const bar = inner.indexOf("|");
      const shown = bar >= 0 ? inner.slice(bar + 1) : inner;
      return {
        changes: { from: link.from, to: link.to, insert: shown },
        range: EditorSelection.cursor(link.from + shown.length),
      };
    }
    const text = state.doc.sliceString(from, to);
    if (/[[\]\n]/.test(text)) return none;
    if (from === to) {
      return {
        changes: { from, insert: "[[]]" },
        range: EditorSelection.cursor(from + 2),
      };
    }
    return {
      changes: [
        { from, insert: "[[" },
        { from: to, insert: "]]" },
      ],
      range: EditorSelection.range(from + 2, to + 2),
    };
  });
  if (result.changes.empty) return false;
  target.dispatch(state.update(result, { scrollIntoView: true, userEvent: "input.format" }));
  return true;
};
