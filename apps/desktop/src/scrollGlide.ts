import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

/**
 * Stops a smooth scroll that is still gliding when the text is pressed (ticket 055). WebKitGTK keeps it going while
 * the button is down, so a pointer that moves by a pixel selects everything that slid past. Writing the scroll
 * position cancels the glide.
 */
export const stopScrollGlide: Extension = EditorView.domEventHandlers({
  mousedown: (event, view) => {
    if (event.button !== 0) return false;
    const scroller = view.scrollDOM;
    const top = scroller.scrollTop;
    scroller.scrollTop = top > 0 ? top - 1 : top + 1;
    scroller.scrollTop = top;
    return false;
  },
});
