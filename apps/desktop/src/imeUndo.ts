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
 * The editor listens on the content element itself. CodeMirror's event observers skip key events during
 * a composition, and in WebKit the first one right after it, so Control would be missed or stay held.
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

  constructor(private readonly removeCopy: (text: string, target: EventTarget | null) => void) {}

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
      const { data } = event as CompositionEvent;
      if (this.starting && this.control && data && data === this.committed) {
        this.committed = "";
        this.removeCopy(data, event.target);
      }
      this.starting = false;
    } else if (event.type === "compositionend") {
      this.starting = false;
      this.committed = (event as CompositionEvent).data;
    } else {
      if (event.type === "blur") this.control = false;
      this.committed = "";
    }
  }
}

function removeFromEditor(view: EditorView, text: string) {
  const { empty, head } = view.state.selection.main;
  const from = head - text.length;
  if (!empty || from < 0 || view.state.sliceDoc(from, head) !== text) return;
  view.dispatch({ changes: { from, to: head }, userEvent: "delete" });
}

export function imeUndo(): Extension {
  return ViewPlugin.define((view) => {
    const undo = new ImeUndo((text) => removeFromEditor(view, text));
    for (const type of EVENTS) view.contentDOM.addEventListener(type, undo);
    return {
      destroy() {
        for (const type of EVENTS) view.contentDOM.removeEventListener(type, undo);
      },
    };
  });
}

/** `setRangeText` sends no event, and the insert that follows reports the field's new value. */
function removeFromField(field: EventTarget | null, text: string) {
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
  const { selectionStart: head, selectionEnd, value } = field;
  if (head === null || head !== selectionEnd || !value.slice(0, head).endsWith(text)) return;
  field.setRangeText("", head - text.length, head, "end");
}

/**
 * The same fix for every text field on the page: the Project name, the Binder rename field and the find
 * card. Returns the function that removes it.
 */
export function imeUndoInFields(): () => void {
  const undo = new ImeUndo((text, target) => removeFromField(target, text));
  for (const type of EVENTS) document.addEventListener(type, undo, true);
  return () => {
    for (const type of EVENTS) document.removeEventListener(type, undo, true);
  };
}
