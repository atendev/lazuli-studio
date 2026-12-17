import { EditorView } from "@codemirror/view";

/** Tracks an IME composition or a mouse drag, the two moments a reload must wait for. */
export class BusyTracker {
  private composing = false;
  private dragging = false;
  private readonly stopDrag = () => {
    document.removeEventListener("mouseup", this.stopDrag, true);
    this.dragging = false;
    this.release();
  };

  constructor(private readonly onIdle: () => void) {}

  get active(): boolean {
    return this.composing || this.dragging;
  }

  /** The editor extension that feeds this tracker. */
  extension() {
    return EditorView.domEventHandlers({
      compositionstart: () => {
        this.composing = true;
        return false;
      },
      compositionend: () => {
        // CodeMirror reads the composed text after this event, so let it finish first.
        setTimeout(() => {
          this.composing = false;
          this.release();
        }, 0);
        return false;
      },
      mousedown: (event) => {
        if (event.button === 0) {
          this.dragging = true;
          document.addEventListener("mouseup", this.stopDrag, true);
        }
        return false;
      },
    });
  }

  private release() {
    if (!this.active) this.onIdle();
  }

  dispose() {
    document.removeEventListener("mouseup", this.stopDrag, true);
  }
}
