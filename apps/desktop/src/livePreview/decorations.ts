import { syntaxTree } from "@codemirror/language";
import type { EditorState, Range, SelectionRange } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  hoverTooltip,
  type Tooltip,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import type { SyntaxNodeRef } from "@lezer/common";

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

class BulletWidget extends WidgetType {
  override eq(other: WidgetType): boolean {
    return other instanceof BulletWidget;
  }
  override toDOM(): HTMLElement {
    const el = document.createElement("span");
    el.className = "lp-bullet";
    el.textContent = "•";
    return el;
  }
}

class SceneBreakWidget extends WidgetType {
  override eq(other: WidgetType): boolean {
    return other instanceof SceneBreakWidget;
  }
  override toDOM(): HTMLElement {
    const el = document.createElement("span");
    el.className = "lp-scene-glyphs";
    el.textContent = "***";
    return el;
  }
}

const bulletWidget = new BulletWidget();
const sceneWidget = new SceneBreakWidget();

/** Subtrees v0.1.0 keeps as written (partial rule): everything inside shows as source, and the hint hangs on them. */
export const KEPT = new Set([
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
  "TaskMarker",
]);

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
]);

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** Inline forms that style their text and hide their delimiter nodes while no selection touches them. */
const INLINE: Record<string, { cls: string; mark: string; descend: boolean }> = {
  StrongEmphasis: { cls: "lp-strong", mark: "EmphasisMark", descend: true },
  Emphasis: { cls: "lp-em", mark: "EmphasisMark", descend: true },
  Strikethrough: { cls: "lp-strike", mark: "StrikethroughMark", descend: true },
  Underline: { cls: "lp-underline", mark: "UnderlineMark", descend: true },
  Highlight: { cls: "lp-highlight", mark: "HighlightMark", descend: true },
  InlineCode: { cls: "lp-icode", mark: "CodeMark", descend: false },
};

export type Ranges = readonly { from: number; to: number }[];

function touchesRange(sel: readonly SelectionRange[], from: number, to: number): boolean {
  for (const r of sel) if (r.from <= to && r.to >= from) return true;
  return false;
}

/** Plan every decoration for the text inside `ranges`. */
export function planDecorations(state: EditorState, ranges: Ranges): Piece[] {
  const out: Piece[] = [];
  const sel = state.selection.ranges;
  const doc = state.doc;
  const tree = syntaxTree(state);

  const lineTouched = (n: number): boolean => {
    const l = doc.line(n);
    return touchesRange(sel, l.from, l.to);
  };

  /** The first and last line numbers of [from, to] that fall inside the visible ranges. */
  const eachLine = (
    from: number,
    to: number,
    fn: (lineNo: number, first: boolean, last: boolean) => void,
  ): void => {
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
  };

  const listLines = new Map<
    number,
    { depth: number; markFrom: number; markTo: number; ordered: boolean; first: boolean }
  >();
  let listDepth = 0;
  let quoteDepth = 0;

  const hideMark = (from: number, to: number, extraSpace: boolean): void => {
    const end = extraSpace && doc.sliceString(to, to + 1) === " " ? to + 1 : to;
    if (end > from) out.push({ from, to: end, kind: "hide", cls: "" });
  };

  const kept = (node: SyntaxNodeRef): void => {
    const { name, from, to } = node;
    if (to <= from) return;
    const multiLine = doc.lineAt(from).number !== doc.lineAt(to).number;
    out.push({ from, to, kind: "mark", cls: "lp-kept" });
    if (name === "Annotation" || name === "Footnote") {
      const marks = node.node.getChildren(
        name === "Annotation" ? "AnnotationMark" : "FootnoteMark",
      );
      const open = marks[0];
      const close = marks[1];
      if (open && close) {
        out.push({ from: open.from, to: open.to, kind: "mark", cls: "lp-kept-mark" });
        out.push({ from: close.from, to: close.to, kind: "mark", cls: "lp-kept-mark" });
        out.push({ from: open.to, to: close.from, kind: "mark", cls: "lp-kept-words" });
      }
    } else if (KEPT_ALL_SOURCE.has(name)) {
      out.push({ from, to, kind: "mark", cls: "lp-kept-mark" });
    }
    if (name === "Table" || (multiLine && name === "Annotation")) {
      const mono = name === "Table" ? " lp-source-mono" : "";
      eachLine(from, to, (n, first, last) => {
        const line = doc.line(n);
        const cls = `lp-source-block${mono}${first ? " lp-source-first" : ""}${last ? " lp-source-last" : ""}`;
        out.push({ from: line.from, to: line.from, kind: "line", cls });
      });
    }
  };

  const enter = (node: SyntaxNodeRef): boolean | undefined => {
    const name = node.name;
    if (name === "Frontmatter") return false;
    if (KEPT.has(name)) {
      kept(node);
      return false;
    }

    const atx = /^ATXHeading([1-6])$/.exec(name);
    if (atx) {
      const level = atx[1];
      const no = doc.lineAt(node.from).number;
      const line = doc.line(no);
      out.push({ from: line.from, to: line.from, kind: "line", cls: `lp-h lp-h${level}` });
      if (!lineTouched(no)) {
        const marks = node.node.getChildren("HeaderMark");
        const first = marks[0];
        if (first) hideMark(first.from, first.to, true);
        const last = marks.length > 1 ? marks[marks.length - 1] : undefined;
        if (first && last && last.from > first.to) {
          let from = last.from;
          while (from > first.to && doc.sliceString(from - 1, from) === " ") from--;
          out.push({ from, to: last.to, kind: "hide", cls: "" });
        }
      }
      return false;
    }

    const setext = /^SetextHeading([12])$/.exec(name);
    if (setext) {
      const level = setext[1];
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
      return;
    }

    if (name === "Blockquote") {
      quoteDepth++;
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
          cls: quoteDepth > 1 ? "lp-quote lp-quote-deep" : "lp-quote",
          style: `--lp-quote-depth:${quoteDepth}`,
        });
      });
      return;
    }

    if (name === "QuoteMark") {
      const no = doc.lineAt(node.from).number;
      if (!lineTouched(no)) hideMark(node.from, node.to, true);
      return;
    }

    if (name === "FencedCode") {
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
    }

    if (name === "HorizontalRule") {
      const no = doc.lineAt(node.from).number;
      out.push({ from: doc.line(no).from, to: doc.line(no).from, kind: "line", cls: "lp-scene" });
      if (!lineTouched(no))
        out.push({ from: node.from, to: node.to, kind: "widget", cls: "", widget: "scene" });
      return false;
    }

    if (name === "BulletList" || name === "OrderedList") {
      listDepth++;
      return;
    }

    if (name === "ListItem") {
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
      return;
    }

    const inline = INLINE[name];
    if (inline && node.to > node.from) {
      out.push({ from: node.from, to: node.to, kind: "mark", cls: inline.cls });
      if (!touchesRange(sel, node.from, node.to)) {
        for (const m of node.node.getChildren(inline.mark)) hideMark(m.from, m.to, false);
      }
      return inline.descend;
    }

    if (name === "Link") {
      const marks = node.node.getChildren("LinkMark");
      const url = node.node.getChild("URL");
      const label = node.node.getChild("LinkLabel");
      const open = marks[0];
      const close = marks[1];
      if (!open || !close || close.from <= open.to || (!url && !label)) return;
      if (label && label.to - label.from <= 2) return;
      const external = url ? SCHEME.test(doc.sliceString(url.from, url.to)) : false;
      out.push({
        from: open.to,
        to: close.from,
        kind: "mark",
        cls: external ? "lp-link lp-link-ext" : "lp-link",
      });
      if (!touchesRange(sel, node.from, node.to)) {
        hideMark(open.from, open.to, false);
        if (node.to > close.from)
          out.push({ from: close.from, to: node.to, kind: "hide", cls: "" });
      }
      return;
    }

    if (name === "Autolink") {
      const url = node.node.getChild("URL");
      if (!url) return false;
      out.push({ from: url.from, to: url.to, kind: "mark", cls: "lp-link lp-link-ext" });
      if (!touchesRange(sel, node.from, node.to)) {
        for (const m of node.node.getChildren("LinkMark")) hideMark(m.from, m.to, false);
      }
      return false;
    }

    if (name === "URL") {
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
    }

    if (name === "Escape") {
      if (!touchesRange(sel, node.from, node.to)) hideMark(node.from, node.from + 1, false);
      return false;
    }

    if (name === "HardBreak") {
      out.push({ from: node.from, to: node.to, kind: "mark", cls: "lp-hardbreak" });
      return false;
    }

    return;
  };

  const leave = (node: SyntaxNodeRef): void => {
    if (node.name === "Blockquote") quoteDepth--;
    else if (node.name === "BulletList" || node.name === "OrderedList") listDepth--;
  };

  for (const r of ranges) tree.iterate({ from: r.from, to: r.to, enter, leave });

  for (const [n, info] of listLines) {
    const line = doc.line(n);
    const touched = lineTouched(n);
    const hang = info.ordered ? Math.max(1.4, (info.markTo - info.markFrom + 1) * 0.62 + 0.4) : 1.4;
    out.push({
      from: line.from,
      to: line.from,
      kind: "line",
      cls: info.first ? "lp-li lp-li-first" : "lp-li",
      style: `--lp-depth:${info.depth};--lp-hang:${hang}em`,
    });
    if (touched) continue;
    const indentEnd = line.from + (/^[ \t]*/.exec(line.text)?.[0].length ?? 0);
    const markStart = info.markFrom >= 0 ? info.markFrom : indentEnd;
    if (markStart > line.from) out.push({ from: line.from, to: markStart, kind: "hide", cls: "" });
    if (info.markFrom >= 0 && !info.ordered) {
      const end =
        doc.sliceString(info.markTo, info.markTo + 1) === " " ? info.markTo + 1 : info.markTo;
      out.push({ from: info.markFrom, to: end, kind: "widget", cls: "", widget: "bullet" });
    } else if (info.markFrom >= 0) {
      const end =
        doc.sliceString(info.markTo, info.markTo + 1) === " " ? info.markTo + 1 : info.markTo;
      out.push({ from: info.markFrom, to: end, kind: "mark", cls: "lp-num" });
    }
  }

  return out;
}

function toRanges(pieces: Piece[]): Range<Decoration>[] {
  const out: Range<Decoration>[] = [];
  for (const p of pieces) {
    if (p.kind === "line") {
      const attributes: Record<string, string> = {};
      if (p.style) attributes.style = p.style;
      out.push(Decoration.line({ class: p.cls, attributes }).range(p.from));
    } else if (p.to > p.from) {
      if (p.kind === "mark") out.push(Decoration.mark({ class: p.cls }).range(p.from, p.to));
      else if (p.kind === "hide")
        out.push(Decoration.mark({ class: "lp-hide" }).range(p.from, p.to));
      else
        out.push(
          Decoration.replace({ widget: p.widget === "bullet" ? bulletWidget : sceneWidget }).range(
            p.from,
            p.to,
          ),
        );
    }
  }
  return out;
}

export function buildDecorations(state: EditorState, ranges: Ranges): DecorationSet {
  return Decoration.set(toRanges(planDecorations(state, ranges)), true);
}

function lineRanges(view: EditorView): Ranges {
  const out: { from: number; to: number }[] = [];
  const doc = view.state.doc;
  for (const r of view.visibleRanges) {
    const from = doc.lineAt(r.from).from;
    const to = doc.lineAt(r.to).to;
    const last = out[out.length - 1];
    if (last && from <= last.to + 1) last.to = Math.max(last.to, to);
    else out.push({ from, to });
  }
  return out;
}

export const decorationsPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildDecorations(view.state, lineRanges(view));
    }
    update(update: ViewUpdate): void {
      if (
        update.docChanged ||
        update.selectionSet ||
        update.viewportChanged ||
        syntaxTree(update.state) !== syntaxTree(update.startState)
      ) {
        this.decorations = buildDecorations(update.state, lineRanges(update.view));
      }
    }
  },
  { decorations: (v) => v.decorations },
);

export const KEPT_HINT = "Kept as written. Lazuli does not render this yet.";

/** The hint for the kept span at `pos`, or null. It reads the same plan the decorations come from, so the two never disagree. */
export function keptHintAt(state: EditorState, pos: number): Tooltip | null {
  const line = state.doc.lineAt(pos);
  const span = planDecorations(state, [{ from: line.from, to: line.to }]).find(
    (p) =>
      p.kind === "mark" && p.cls.split(" ").includes("lp-kept") && p.from <= pos && pos <= p.to,
  );
  if (!span) return null;
  return {
    pos: span.from,
    end: span.to,
    above: true,
    create() {
      const dom = document.createElement("div");
      dom.className = "lp-kept-hint";
      dom.textContent = KEPT_HINT;
      return { dom };
    },
  };
}

/** The hover hint on a kept span. */
export const keptHint = hoverTooltip((view, pos) => keptHintAt(view.state, pos));
