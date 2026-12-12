import { type EditorState, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { styledLineText } from "./decorations";
import { findFrontmatter } from "./grammar";

/**
 * Frontmatter is a "Properties" pill. A selection head inside it (after the first character, up to the closing
 * line's end) or a click on the pill shows the YAML as a source panel under the pill. A click only moves the
 * cursor, so the open state is a function of the selection and needs no state of its own.
 */

class PillWidget extends WidgetType {
  constructor(readonly intoFrontmatter: number) {
    super();
  }
  override eq(other: WidgetType): boolean {
    return other instanceof PillWidget && other.intoFrontmatter === this.intoFrontmatter;
  }
  override toDOM(view: EditorView): HTMLElement {
    const el = document.createElement("div");
    el.className = "lp-pill";
    el.textContent = "Properties";
    el.setAttribute("role", "button");
    el.addEventListener("mousedown", (event) => {
      event.preventDefault();
      view.dispatch({ selection: { anchor: this.intoFrontmatter }, scrollIntoView: true });
      view.focus();
    });
    return el;
  }
  override ignoreEvent(): boolean {
    return true;
  }
}

export function frontmatterEnd(state: EditorState): number {
  const found = findFrontmatter(state.doc.sliceString(0, 64 * 1024));
  return found ? found.closeEnd : -1;
}

function build(state: EditorState): DecorationSet {
  const end = frontmatterEnd(state);
  if (end < 0) return Decoration.none;
  const open = state.selection.ranges.some((r) => r.head > 0 && r.head <= end);
  const into = Math.min(state.doc.line(1).to + 1, end);
  if (!open)
    return Decoration.set([
      Decoration.replace({ widget: new PillWidget(into), block: true }).range(0, end),
    ]);
  const out = [Decoration.widget({ widget: new PillWidget(into), block: true, side: -1 }).range(0)];
  const last = state.doc.lineAt(end).number;
  for (let n = 1; n <= last; n++) {
    const cls = `lp-yaml${n === 1 ? " lp-yaml-first" : ""}${n === last ? " lp-yaml-last" : ""}`;
    const line = state.doc.line(n);
    out.push(Decoration.line({ class: cls }).range(line.from));
    if (line.to > line.from) out.push(styledLineText.range(line.from, line.to));
  }
  return Decoration.set(out, true);
}

export const frontmatterField = StateField.define<DecorationSet>({
  create: build,
  update(value, tr) {
    return tr.docChanged || tr.selection ? build(tr.state) : value;
  },
  provide: (f) => EditorView.decorations.from(f),
});
