import type { Extension } from "@codemirror/state";
import { type EditorView, ViewPlugin } from "@codemirror/view";

/**
 * Mozc's Ctrl+Backspace after a commit asks the app to delete the committed word, then reopens it as a
 * composition. WebKitGTK drops the delete request (its GTK input method never connects
 * `delete-surrounding`), so the word would show twice. This removes the old copy.
 *
 * It acts only when all of these hold: Control is still down, the composition that starts is the text of
 * the last commit, and that text sits right before the caret. Any other key or a click forgets the commit.
 */
class ImeUndo {
  committed = "";
  control = false;
  starting = false;
}

export function imeUndo(): Extension {
  return ViewPlugin.fromClass(ImeUndo, {
    eventObservers: {
      keydown(event: KeyboardEvent) {
        if (event.key === "Control") this.control = true;
        else if (event.key !== "Unidentified" && event.keyCode !== 229) this.committed = "";
      },
      keyup(event: KeyboardEvent) {
        if (event.key === "Control") this.control = false;
      },
      mousedown() {
        this.committed = "";
      },
      blur() {
        this.control = false;
        this.committed = "";
      },
      compositionstart() {
        this.starting = true;
      },
      compositionend(event: CompositionEvent) {
        this.starting = false;
        this.committed = event.data;
      },
      // By `beforeinput` WebKit has picked where the composition goes, and a delete there leaves it unpainted.
      compositionupdate(event: CompositionEvent, view: EditorView) {
        if (!this.starting) return;
        this.starting = false;
        const text = event.data;
        if (!this.control || !text || text !== this.committed) return;
        const { empty, head } = view.state.selection.main;
        const from = head - text.length;
        if (!empty || from < 0 || view.state.sliceDoc(from, head) !== text) return;
        view.dispatch({ changes: { from, to: head }, userEvent: "delete" });
      },
    },
  });
}
