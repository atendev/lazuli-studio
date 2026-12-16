import { syntaxTree } from "@codemirror/language";
import { type EditorState, type Range, StateField } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  hoverTooltip,
  type Tooltip,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { embedSpec } from "./embed";
import { type Piece, planDecorations, type Ranges } from "./plan";
import { linksChanged, projectLinksFacet } from "./projectLinks";
import { bulletWidget, ImageWidget, sceneWidget } from "./widgets";

function toRanges(pieces: readonly Piece[]): Range<Decoration>[] {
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
