import { events } from "./bindings";
import type { EditorController } from "./editorController";
import { useEvent } from "./hooks";

/** Feeds the core's outside-change events for the window's open Document to the editor. */
export function useOutsideEvents(controller: EditorController) {
  useEvent(events.documentChanged, ({ id, text, hash }) => {
    controller.outside.changed(id, text, hash);
  });
}
