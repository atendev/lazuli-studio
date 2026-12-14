import type { Extension } from "@codemirror/state";
import { type EditorView, ViewPlugin } from "@codemirror/view";

/**
 * Mozc's Ctrl+Backspace after a commit asks the app to delete the committed word, then reopens it as a
 * composition. WebKitGTK drops the delete request (its GTK input method never connects
 * `delete-surrounding`), so the word would show twice. This removes the old copy.
 *
 * It acts only when all of these hold: Control is still down, the composition that starts is the text of
 * the last commit, and that text sits right before the caret. Any other key or a click forgets the commit.
 *
 * It listens on the content element itself. CodeMirror's event observers skip key events during a
 * composition, and in WebKit the first one right after it, so Control would be missed or stay held.
 */
const EVENTS = [
  "keydown",
  "keyup",
  "mousedown",
  "blur",
  "compositionstart",
  "compositionupdate",
  "compositionend",
];

class ImeUndo {
  private committed = "";
  private control = false;
  private starting = false;

  constructor(private readonly view: EditorView) {
    for (const type of EVENTS) view.contentDOM.addEventListener(type, this);
  }

  destroy() {
    for (const type of EVENTS) this.view.contentDOM.removeEventListener(type, this);
  }

  handleEvent(event: Event) {
    if (event.type === "keydown") {
      const { key, keyCode } = event as KeyboardEvent;
      if (key === "Control") this.control = true;
      else if (key !== "Unidentified" && keyCode !== 229) this.committed = "";
    } else if (event.type === "keyup") {
      if ((event as KeyboardEvent).key === "Control") this.control = false;
    } else if (event.type === "compositionstart") {
      this.starting = true;
    } else if (event.type === "compositionupdate") {
      // By `beforeinput` WebKit has picked where the composition goes, and a delete there leaves it unpainted.
      if (this.starting) this.removeCopy((event as CompositionEvent).data);
      this.starting = false;
    } else if (event.type === "compositionend") {
      this.starting = false;
      this.committed = (event as CompositionEvent).data;
    } else {
      if (event.type === "blur") this.control = false;
      this.committed = "";
    }
  }

  private removeCopy(text: string) {
    if (!this.control || !text || text !== this.committed) return;
    const { empty, head } = this.view.state.selection.main;
    const from = head - text.length;
    if (!empty || from < 0 || this.view.state.sliceDoc(from, head) !== text) return;
    this.committed = "";
    this.view.dispatch({ changes: { from, to: head }, userEvent: "delete" });
  }
}

export function imeUndo(): Extension {
  return ViewPlugin.define((view) => new ImeUndo(view));
}
