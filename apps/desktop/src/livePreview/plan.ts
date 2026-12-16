import { syntaxTree } from "@codemirror/language";
import type { EditorState, SelectionRange, Text } from "@codemirror/state";
import type { SyntaxNodeRef } from "@lezer/common";
import { embedSpec, SCHEME } from "./embed";
import { documentTarget, type ProjectLinks, projectLinksFacet } from "./projectLinks";

/**
 * Live preview decorations. They are drawn from the Lezer tree and never touch the document, so the
 * editor's text stays the file's text (partial rule, item 8). A marker hides only while no selection
 * touches its element (inline marks) or its line (line marks), so the cursor changes which markers show
 * and never the height of another line (item 6): every line class is set whether or not the cursor is on it.
 */

/** One decoration before it becomes a `Decoration`. Exposed so tests can read the plan as plain data. */
export interface Piece {
  from: number;
  to: number;
  /** `line` is a line class, `mark` a styled span, `hide` a removed marker, `widget` a replacement. */
  kind: "line" | "mark" | "hide" | "widget";
  cls: string;
  /** Extra line attributes such as the list depth. */
  style?: string;
  widget?: "bullet" | "scene";
}

export type Ranges = readonly { from: number; to: number }[];

/** Subtrees v0.1.0 keeps as written (partial rule): everything inside shows as source, and the hint hangs on them. */
const KEPT = [
  "Table",
  "Image",
  "HTMLBlock",
  "HTMLTag",
  "Comment",
  "CommentBlock",
  "ProcessingInstruction",
  "CodeBlock",
  "LinkReference",
  "Annotation",
  "Footnote",
  "FootnoteRef",
  "AnnotationBlock",
  "MathBlock",
  "Embed",
  "TaskMarker",
];

/** Kept spans whose characters are all syntax, so they take the mono source style as a whole. */
const KEPT_ALL_SOURCE = new Set([
  "Image",
  "HTMLBlock",
  "HTMLTag",
  "Comment",
  "CommentBlock",
  "ProcessingInstruction",
  "LinkReference",
  "TaskMarker",
  "FootnoteRef",
  "MathBlock",
  "Embed",
]);

/** The six Palette emoji of a coloured highlight. They stay visible as characters in v0.1.0. */
const PALETTE = new Set(["🔴", "🟠", "🟡", "🟢", "🔵", "🟣"]);

interface ListLine {
  depth: number;
  markFrom: number;
  markTo: number;
  ordered: boolean;
  first: boolean;
}

/** What every node handler reads and writes while the tree is walked. */
interface PlanContext {
  out: Piece[];
  doc: Text;
  sel: readonly SelectionRange[];
  links: ProjectLinks | null;
  listLines: Map<number, ListLine>;
  listDepth: number;
  quoteDepth: number;
  lineTouched(lineNo: number): boolean;
  eachLine(
    from: number,
    to: number,
    fn: (lineNo: number, first: boolean, last: boolean) => void,
  ): void;
  hideMark(from: number, to: number, extraSpace: boolean): void;
}

/** Returns `false` to skip the node's children, like a Lezer `enter` callback. */
type NodeHandler = (node: SyntaxNodeRef, ctx: PlanContext) => boolean | undefined;

function touchesRange(sel: readonly SelectionRange[], from: number, to: number): boolean {
  for (const r of sel) if (r.from <= to && r.to >= from) return true;
  return false;
}

const skip: NodeHandler = () => false;

const kept: NodeHandler = (node, { out, doc, eachLine }) => {
  const { name, from, to } = node;
  if (to <= from) return false;
  const multiLine = doc.lineAt(from).number !== doc.lineAt(to).number;
  out.push({ from, to, kind: "mark", cls: "lp-kept" });
  if (name === "Annotation" || name === "Footnote") {
    const marks = node.node.getChildren(name === "Annotation" ? "AnnotationMark" : "FootnoteMark");
    const open = marks[0];
    const close = marks[1];
    if (open && close) {
      out.push({ from: open.from, to: open.to, kind: "mark", cls: "lp-kept-mark" });
      out.push({ from: close.from, to: close.to, kind: "mark", cls: "lp-kept-mark" });
      out.push({ from: open.to, to: close.from, kind: "mark", cls: "lp-kept-words" });
    }
  } else if (name === "AnnotationBlock") {
    const close = doc.sliceString(from + 2, to).indexOf("%%");
    out.push({ from, to: from + 2, kind: "mark", cls: "lp-kept-mark" });
    out.push({ from: from + 2, to, kind: "mark", cls: "lp-kept-words" });
    if (close >= 0)
      out.push({
        from: from + 2 + close,
        to: from + 4 + close,
        kind: "mark",
        cls: "lp-kept-mark",
      });
  } else if (KEPT_ALL_SOURCE.has(name)) {
    out.push({ from, to, kind: "mark", cls: "lp-kept-mark" });
  }
  if (
    name === "Table" ||
    name === "MathBlock" ||
    name === "AnnotationBlock" ||
    (multiLine && name === "Annotation")
  ) {
    const mono = name === "Table" || name === "MathBlock" ? " lp-source-mono" : "";
    eachLine(from, to, (n, first, last) => {
      const line = doc.line(n);
      const cls = `lp-source-block${mono}${first ? " lp-source-first" : ""}${last ? " lp-source-last" : ""}`;
      out.push({ from: line.from, to: line.from, kind: "line", cls });
    });
  }
  return false;
};

/** `![[file.png|400]]` and `![alt|400](path)`: the source line hides or shows, and `imageBlocksField` draws the image. */
const embed: NodeHandler = (node, ctx) => {
  const { out, doc, sel, links } = ctx;
  const { from, to } = node;
  const spec = embedSpec(doc, node.node, links);
  if (spec === "kept") return kept(node, ctx);
  if (spec === "missing") {
    out.push({ from, to, kind: "mark", cls: "lp-embed-src lp-missing" });
    return false;
  }
  if (touchesRange(sel, doc.lineAt(from).from, doc.lineAt(to).to))
    out.push({ from, to, kind: "mark", cls: "lp-embed-src" });
  else out.push({ from, to, kind: "hide", cls: "" });
  return false;
};

/** `[[Name]]`, `[[Name|text]]`, `[[Name#Heading]]`: the shown text is the link, the rest hides off the cursor. */
const wiki: NodeHandler = (node, { out, doc, sel, links }) => {
  const { from, to } = node;
  const inner = doc.sliceString(from + 2, to - 2);
  const bar = inner.indexOf("|");
  const target = documentTarget(inner);
  const missing = links !== null && target !== "" && !links.resolveDocument(target);
  const shownFrom = bar < 0 ? from + 2 : from + 3 + bar;
  out.push({
    from: shownFrom,
    to: to - 2,
    kind: "mark",
    cls: missing ? "lp-link lp-wiki lp-missing" : "lp-link lp-wiki",
  });
  if (!touchesRange(sel, from, to)) {
    out.push({ from, to: shownFrom, kind: "hide", cls: "" });
    out.push({ from: to - 2, to, kind: "hide", cls: "" });
  }
  return false;
};

const atxHeading: NodeHandler = (node, { out, doc, lineTouched, hideMark }) => {
  const level = node.name.slice(-1);
  const no = doc.lineAt(node.from).number;
  const line = doc.line(no);
  out.push({ from: line.from, to: line.from, kind: "line", cls: `lp-h lp-h${level}` });
  if (lineTouched(no)) return false;
  const marks = node.node.getChildren("HeaderMark");
  const first = marks[0];
  if (first) hideMark(first.from, first.to, true);
  const last = marks.length > 1 ? marks[marks.length - 1] : undefined;
  if (first && last && last.from > first.to) {
    let from = last.from;
    while (from > first.to && doc.sliceString(from - 1, from) === " ") from--;
    out.push({ from, to: last.to, kind: "hide", cls: "" });
  }
  return false;
};

const setextHeading: NodeHandler = (node, { out, doc, eachLine }) => {
  const level = node.name.slice(-1);
  const lastNo = doc.lineAt(node.to).number;
  eachLine(node.from, node.to, (n) => {
    const line = doc.line(n);
    const underline = n === lastNo;
    out.push({
      from: line.from,
      to: line.from,
      kind: "line",
      cls: underline ? "lp-setext-rule" : `lp-h lp-h${level}`,
    });
  });
  return undefined;
};

const blockquote: NodeHandler = (node, ctx) => {
  const { out, doc, eachLine } = ctx;
  const depth = ++ctx.quoteDepth;
  const head = doc.lineAt(node.from);
  const callout = /^(?:>\s?)+(\[![^\]\n]*\])/.exec(head.text);
  if (callout?.[1]) {
    const from = head.from + callout[0].length - callout[1].length;
    out.push({ from, to: from + callout[1].length, kind: "mark", cls: "lp-kept lp-kept-mark" });
  }
  eachLine(node.from, node.to, (n) => {
    const line = doc.line(n);
    out.push({
      from: line.from,
      to: line.from,
      kind: "line",
      cls: depth > 1 ? "lp-quote lp-quote-deep" : "lp-quote",
      style: `--lp-quote-depth:${depth}`,
    });
  });
  return undefined;
};

const quoteMark: NodeHandler = (node, { doc, lineTouched, hideMark }) => {
  if (!lineTouched(doc.lineAt(node.from).number)) hideMark(node.from, node.to, true);
  return undefined;
};

const fencedCode: NodeHandler = (node, { out, doc, sel, eachLine }) => {
  const touched = touchesRange(sel, node.from, node.to);
  const closed = node.node.getChildren("CodeMark").length > 1;
  eachLine(node.from, node.to, (n, first, last) => {
    const line = doc.line(n);
    const fence = first || (last && closed);
    const cls = `lp-code ${first ? "lp-code-first" : ""} ${last ? "lp-code-last" : ""} ${fence ? "lp-fence" : ""}`;
    out.push({
      from: line.from,
      to: line.from,
      kind: "line",
      cls: cls.replace(/\s+/g, " ").trim(),
    });
    if (fence && !touched && line.to > line.from) {
      out.push({ from: line.from, to: line.to, kind: "mark", cls: "lp-fence-hidden" });
    }
  });
  return false;
};

const horizontalRule: NodeHandler = (node, { out, doc, lineTouched }) => {
  const no = doc.lineAt(node.from).number;
  out.push({ from: doc.line(no).from, to: doc.line(no).from, kind: "line", cls: "lp-scene" });
  if (!lineTouched(no))
    out.push({ from: node.from, to: node.to, kind: "widget", cls: "", widget: "scene" });
  return false;
};

const list: NodeHandler = (_node, ctx) => {
  ctx.listDepth++;
  return undefined;
};

const listItem: NodeHandler = (node, { doc, listLines, listDepth, eachLine }) => {
  const mark = node.node.getChild("ListMark");
  const ordered = node.node.parent?.name === "OrderedList";
  const firstNo = doc.lineAt(node.from).number;
  eachLine(node.from, node.to, (n) => {
    listLines.set(n, {
      depth: listDepth,
      markFrom: n === firstNo && mark ? mark.from : -1,
      markTo: n === firstNo && mark ? mark.to : -1,
      ordered,
      first: n === firstNo,
    });
  });
  return undefined;
};

/** Inline forms that style their text and hide their delimiter nodes while no selection touches them. */
function inlineForm(cls: string, markName: string, descend: boolean): NodeHandler {
  return (node, { out, doc, sel, hideMark }) => {
    if (node.to <= node.from) return undefined;
    out.push({ from: node.from, to: node.to, kind: "mark", cls });
    if (node.name === "Highlight") {
      const open = node.node.getChild("HighlightMark");
      if (open && PALETTE.has(doc.sliceString(open.to, open.to + 2)))
        out.push({ from: open.to, to: open.to + 2, kind: "mark", cls: "lp-hl-emoji" });
    }
    if (!touchesRange(sel, node.from, node.to)) {
      for (const m of node.node.getChildren(markName)) hideMark(m.from, m.to, false);
    }
    return descend;
  };
}

const link: NodeHandler = (node, { out, doc, sel, hideMark }) => {
  const marks = node.node.getChildren("LinkMark");
  const url = node.node.getChild("URL");
  const label = node.node.getChild("LinkLabel");
  const open = marks[0];
  const close = marks[1];
  if (!open || !close || close.from <= open.to || (!url && !label)) return undefined;
  if (label && label.to - label.from <= 2) return undefined;
  const external = url ? SCHEME.test(doc.sliceString(url.from, url.to)) : false;
  out.push({
    from: open.to,
    to: close.from,
    kind: "mark",
    cls: external ? "lp-link lp-link-ext" : "lp-link",
  });
  if (!touchesRange(sel, node.from, node.to)) {
    hideMark(open.from, open.to, false);
    if (node.to > close.from) out.push({ from: close.from, to: node.to, kind: "hide", cls: "" });
  }
  return undefined;
};

const autolink: NodeHandler = (node, { out, sel, hideMark }) => {
  const url = node.node.getChild("URL");
  if (!url) return false;
  out.push({ from: url.from, to: url.to, kind: "mark", cls: "lp-link lp-link-ext" });
  if (!touchesRange(sel, node.from, node.to)) {
    for (const m of node.node.getChildren("LinkMark")) hideMark(m.from, m.to, false);
  }
  return false;
};

const bareUrl: NodeHandler = (node, { out }) => {
  const parent = node.node.parent?.name;
  if (
    parent === "Paragraph" ||
    parent === "ListItem" ||
    parent === "TableCell" ||
    parent === "Document"
  ) {
    out.push({ from: node.from, to: node.to, kind: "mark", cls: "lp-link lp-link-ext" });
  }
  return false;
};

const backslashEscape: NodeHandler = (node, { sel, hideMark }) => {
  if (!touchesRange(sel, node.from, node.to)) hideMark(node.from, node.from + 1, false);
  return false;
};

const hardBreak: NodeHandler = (node, { out }) => {
  out.push({ from: node.from, to: node.to, kind: "mark", cls: "lp-hardbreak" });
  return false;
};

/** One handler per node kind. A node with no entry is left undecorated and its children are walked. */
const HANDLERS: Record<string, NodeHandler> = {
  ...Object.fromEntries(KEPT.map((name) => [name, kept])),
  Frontmatter: skip,
  Image: embed,
  Embed: embed,
  WikiLink: wiki,
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`ATXHeading${n}`, atxHeading])),
  SetextHeading1: setextHeading,
  SetextHeading2: setextHeading,
  Blockquote: blockquote,
  QuoteMark: quoteMark,
  FencedCode: fencedCode,
  HorizontalRule: horizontalRule,
  BulletList: list,
  OrderedList: list,
  ListItem: listItem,
  StrongEmphasis: inlineForm("lp-strong", "EmphasisMark", true),
  Emphasis: inlineForm("lp-em", "EmphasisMark", true),
  Strikethrough: inlineForm("lp-strike", "StrikethroughMark", true),
  Underline: inlineForm("lp-underline", "UnderlineMark", true),
  Highlight: inlineForm("lp-highlight", "HighlightMark", true),
  InlineCode: inlineForm("lp-icode", "CodeMark", false),
  Link: link,
  Autolink: autolink,
  URL: bareUrl,
  Escape: backslashEscape,
  HardBreak: hardBreak,
};

function leave(node: SyntaxNodeRef, ctx: PlanContext): void {
  if (node.name === "Blockquote") ctx.quoteDepth--;
  else if (node.name === "BulletList" || node.name === "OrderedList") ctx.listDepth--;
}

/** The line classes and marker widgets of the list lines the walk collected. */
function planListLines(ctx: PlanContext): void {
  const { out, doc, listLines, lineTouched } = ctx;
  for (const [n, info] of listLines) {
    const line = doc.line(n);
    const hang = info.ordered ? Math.max(1.4, (info.markTo - info.markFrom + 1) * 0.62 + 0.4) : 1.4;
    out.push({
      from: line.from,
      to: line.from,
      kind: "line",
      cls: info.first ? "lp-li lp-li-first" : "lp-li",
      style: `--lp-depth:${info.depth};--lp-hang:${hang}em`,
    });
    if (lineTouched(n)) continue;
    const indentEnd = line.from + (/^[ \t]*/.exec(line.text)?.[0].length ?? 0);
    const markStart = info.markFrom >= 0 ? info.markFrom : indentEnd;
    if (markStart > line.from) out.push({ from: line.from, to: markStart, kind: "hide", cls: "" });
    if (info.markFrom < 0) continue;
    const end =
      doc.sliceString(info.markTo, info.markTo + 1) === " " ? info.markTo + 1 : info.markTo;
    if (info.ordered) out.push({ from: info.markFrom, to: end, kind: "mark", cls: "lp-num" });
    else out.push({ from: info.markFrom, to: end, kind: "widget", cls: "", widget: "bullet" });
  }
}

/** Plan every decoration for the text inside `ranges`. */
export function planDecorations(state: EditorState, ranges: Ranges): Piece[] {
  const doc = state.doc;
  const sel = state.selection.ranges;
  const out: Piece[] = [];
  const ctx: PlanContext = {
    out,
    doc,
    sel,
    links: state.facet(projectLinksFacet),
    listLines: new Map(),
    listDepth: 0,
    quoteDepth: 0,
    lineTouched(n) {
      const l = doc.line(n);
      return touchesRange(sel, l.from, l.to);
    },
    /** The first and last line numbers of [from, to] that fall inside the visible ranges. */
    eachLine(from, to, fn) {
      const firstNo = doc.lineAt(from).number;
      const lastNo = doc.lineAt(Math.max(from, to)).number;
      const seen = new Set<number>();
      for (const r of ranges) {
        const a = Math.max(firstNo, doc.lineAt(Math.max(r.from, from)).number);
        const b = Math.min(lastNo, doc.lineAt(Math.min(r.to, Math.max(from, to))).number);
        for (let n = a; n <= b; n++) {
          if (seen.has(n)) continue;
          seen.add(n);
          fn(n, n === firstNo, n === lastNo);
        }
      }
    },
    hideMark(from, to, extraSpace) {
      const end = extraSpace && doc.sliceString(to, to + 1) === " " ? to + 1 : to;
      if (end > from) out.push({ from, to: end, kind: "hide", cls: "" });
    },
  };
  const enter = (node: SyntaxNodeRef): boolean | undefined => HANDLERS[node.name]?.(node, ctx);
  const exit = (node: SyntaxNodeRef): void => leave(node, ctx);
  const tree = syntaxTree(state);
  for (const r of ranges) tree.iterate({ from: r.from, to: r.to, enter, leave: exit });
  planListLines(ctx);
  return out;
}
