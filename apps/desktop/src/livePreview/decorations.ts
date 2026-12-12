import { syntaxTree } from "@codemirror/language";
import {
  type EditorState,
  type Range,
  type SelectionRange,
  StateField,
  type Text,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  hoverTooltip,
  type Tooltip,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import type { SyntaxNode, SyntaxNodeRef } from "@lezer/common";
import { isImageName } from "./linkIndex";
import { documentTarget, linksChanged, type ProjectLinks, projectLinksFacet } from "./projectLinks";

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
  /** `line` is a line class, `mark` a styled span, `hide` a removed marker, `widget` a replacement, `block` a block under a line. */
  kind: "line" | "mark" | "hide" | "widget" | "block";
  cls: string;
  /** Extra line attributes such as the list depth. */
  style?: string;
  widget?: "bullet" | "scene" | "image";
  /** The image a `block` piece draws. */
  image?: ImageSpec;
}

export interface ImageSpec {
  src: string;
  width?: number;
  alt: string;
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

/** A Project image under its line. It is a block widget, so it keeps its place and height whatever the cursor shows. */
class ImageWidget extends WidgetType {
  constructor(private readonly spec: ImageSpec) {
    super();
  }
  override eq(other: WidgetType): boolean {
    return (
      other instanceof ImageWidget &&
      other.spec.src === this.spec.src &&
      other.spec.width === this.spec.width &&
      other.spec.alt === this.spec.alt
    );
  }
  override get estimatedHeight(): number {
    return 140;
  }
  override toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "lp-image";
    const img = document.createElement("img");
    img.src = this.spec.src;
    img.alt = this.spec.alt;
    img.draggable = false;
    if (this.spec.width) img.style.width = `${this.spec.width}px`;
    img.addEventListener("load", () => view.requestMeasure());
    img.addEventListener("error", () => {
      wrap.classList.add("lp-image-broken");
      wrap.textContent = this.spec.alt;
      view.requestMeasure();
    });
    wrap.append(img);
    wrap.addEventListener("mousedown", (event) => {
      event.preventDefault();
      view.dispatch({ selection: { anchor: view.posAtDOM(wrap) } });
      view.focus();
    });
    return wrap;
  }
  override ignoreEvent(): boolean {
    return true;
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
  "FootnoteRef",
  "AnnotationBlock",
  "MathBlock",
  "Embed",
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
  "FootnoteRef",
  "MathBlock",
  "Embed",
]);

/** The six Palette emoji of a coloured highlight. They stay visible as characters in v0.1.0. */
const PALETTE = new Set(["🔴", "🟠", "🟡", "🟢", "🔵", "🟣"]);

/** The width in `|400` or `|400x300`, or undefined. */
function widthOf(text: string): number | undefined {
  const m = /^(\d+)(?:x\d+)?$/.exec(text.trim());
  return m?.[1] ? Number(m[1]) : undefined;
}

/** A Markdown image path made into a Project path ending: decoded, with `./`, `../` and a leading `/` dropped. */
function localTarget(raw: string): string {
  let path = raw;
  try {
    path = decodeURIComponent(raw);
  } catch {
    // keep the path as written
  }
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (part === ".." && parts.length > 0) parts.pop();
    else if (part !== "" && part !== "." && part !== "..") parts.push(part);
  }
  return parts.join("/");
}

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

/**
 * What an `Image` or `Embed` node draws: the image to show, `"missing"` when it names a Project image that is
 * not there, or `"kept"` when it is some other embed (shown as source).
 */
function embedSpec(
  doc: Text,
  node: SyntaxNode,
  links: ProjectLinks | null,
): ImageSpec | "kept" | "missing" {
  const { from, to } = node;
  let target: string;
  let width: number | undefined;
  let alt: string;
  if (node.name === "Embed") {
    const inner = doc.sliceString(from + 3, to - 2);
    const bar = inner.indexOf("|");
    target = (bar < 0 ? inner : inner.slice(0, bar)).trim();
    width = bar < 0 ? undefined : widthOf(inner.slice(bar + 1));
    alt = target;
  } else {
    const url = node.getChild("URL");
    const marks = node.getChildren("LinkMark");
    const raw = url ? doc.sliceString(url.from, url.to).replace(/^<|>$/g, "") : "";
    const close = marks[1];
    if (!url || !close || SCHEME.test(raw)) return "kept";
    target = localTarget(raw);
    const label = doc.sliceString(from + 2, close.from);
    const bar = label.lastIndexOf("|");
    width = bar < 0 ? undefined : widthOf(label.slice(bar + 1));
    alt = width === undefined ? label : label.slice(0, bar);
  }
  if (!isImageName(target)) return "kept";
  const found = links?.resolveImage(target);
  if (!(links && found)) return "missing";
  const image: ImageSpec = { src: links.imageUrl(found.path), alt };
  if (width !== undefined) image.width = width;
  return image;
}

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
  };

  const links = state.facet(projectLinksFacet);

  /** `![[file.png|400]]` and `![alt|400](path)`: a Project image under its line, or the source. */
  const embed = (node: SyntaxNodeRef): void => {
    const { from, to } = node;
    const spec = embedSpec(doc, node.node, links);
    if (spec === "kept") {
      kept(node);
      return;
    }
    if (spec === "missing") {
      out.push({ from, to, kind: "mark", cls: "lp-embed-src lp-missing" });
      return;
    }
    const line = doc.lineAt(to);
    if (touchesRange(sel, doc.lineAt(from).from, line.to))
      out.push({ from, to, kind: "mark", cls: "lp-embed-src" });
    else out.push({ from, to, kind: "hide", cls: "" });
    out.push({
      from: line.to,
      to: line.to,
      kind: "block",
      cls: "lp-image",
      widget: "image",
      image: spec,
    });
  };

  /** `[[Name]]`, `[[Name|text]]`, `[[Name#Heading]]`: the shown text is the link, the rest hides off the cursor. */
  const wiki = (node: SyntaxNodeRef): void => {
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
  };

  const enter = (node: SyntaxNodeRef): boolean | undefined => {
    const name = node.name;
    if (name === "Frontmatter") return false;
    if (name === "Image" || name === "Embed") {
      embed(node);
      return false;
    }
    if (name === "WikiLink") {
      wiki(node);
      return false;
    }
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
      if (name === "Highlight") {
        const open = node.node.getChild("HighlightMark");
        if (open && PALETTE.has(doc.sliceString(open.to, open.to + 2)))
          out.push({ from: open.to, to: open.to + 2, kind: "mark", cls: "lp-hl-emoji" });
      }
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
    } else if (p.kind === "block") {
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

/**
 * Wraps the text of a styled line in a plain span. CodeMirror takes its usual line height from any short line of
 * bare text, and a heading or a code line taken as the usual one moves the scroll position by thousands of pixels.
 */
export const styledLineText = Decoration.mark({ class: "lp-line-text" });

export function buildDecorations(state: EditorState, ranges: Ranges): DecorationSet {
  const pieces = planDecorations(state, ranges);
  const out = toRanges(pieces);
  for (const from of new Set(pieces.filter((p) => p.kind === "line").map((p) => p.from))) {
    const { to } = state.doc.lineAt(from);
    if (to > from) out.push(styledLineText.range(from, to));
  }
  return Decoration.set(out, true);
}

/** Block widgets cannot come from a view plugin, so the image blocks live in a field of their own. */
function imageBlocks(state: EditorState): DecorationSet {
  const links = state.facet(projectLinksFacet);
  const out: Range<Decoration>[] = [];
  syntaxTree(state).iterate({
    enter(node) {
      if (node.name !== "Image" && node.name !== "Embed") return;
      const spec = embedSpec(state.doc, node.node, links);
      if (typeof spec === "object")
        out.push(
          Decoration.widget({ widget: new ImageWidget(spec), side: 1, block: true }).range(
            state.doc.lineAt(node.to).to,
          ),
        );
      return false;
    },
  });
  return Decoration.set(out, true);
}

export const imageBlocksField = StateField.define<DecorationSet>({
  create: imageBlocks,
  update(value, tr) {
    if (
      tr.docChanged ||
      syntaxTree(tr.state) !== syntaxTree(tr.startState) ||
      tr.effects.some((e) => e.is(linksChanged))
    )
      return imageBlocks(tr.state);
    return value;
  },
  provide: (f) => EditorView.decorations.from(f),
});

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
        update.transactions.some((t) => t.effects.some((e) => e.is(linksChanged))) ||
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
