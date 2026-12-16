import { type EditorView, WidgetType } from "@codemirror/view";

export interface ImageSpec {
  src: string;
  width?: number;
  alt: string;
}

/** A line-marker glyph that replaces source text, such as the list bullet or the scene break. */
class GlyphWidget extends WidgetType {
  constructor(
    private readonly cls: string,
    private readonly glyph: string,
  ) {
    super();
  }
  override eq(other: WidgetType): boolean {
    return other instanceof GlyphWidget && other.cls === this.cls && other.glyph === this.glyph;
  }
  override toDOM(): HTMLElement {
    const el = document.createElement("span");
    el.className = this.cls;
    el.textContent = this.glyph;
    return el;
  }
}

export const bulletWidget = new GlyphWidget("lp-bullet", "•");
export const sceneWidget = new GlyphWidget("lp-scene-glyphs", "***");

/** A Project image under its line. It is a block widget, so it keeps its place and height whatever the cursor shows. */
export class ImageWidget extends WidgetType {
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
