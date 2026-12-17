import { events } from "./bindings";
import { coreErrorOf } from "./coreError";
import type { EditorController, Snapshot } from "./editorController";
import { useEvent } from "./hooks";
import { Icon } from "./Icons";
import { Modal } from "./Modal";
import "./editorPane.css";

/** Feeds the core's outside-change events for the window's open Document to the editor. */
export function useOutsideEvents(controller: EditorController) {
  useEvent(events.documentChanged, ({ id, text, hash }) => {
    controller.outside.changed(id, text, hash);
  });
  useEvent(events.documentMissing, ({ id }) => {
    if (controller.getSnapshot().id === id) controller.outside.markMissing();
  });
}

function errorText(error: unknown): string {
  const kind = coreErrorOf(error)?.kind;
  return kind
    ? `Lazuli couldn’t finish that (${kind}). Nothing was changed.`
    : "Lazuli couldn’t finish that. Nothing was changed.";
}

/** File changed outside Lazuli, layout A: the question in words and two buttons. It never stacks. */
export function OutsideChangeLayer({
  controller,
  name,
  state,
}: {
  controller: EditorController;
  name: string;
  state: Snapshot;
}) {
  if (!state.conflict || state.missing) return null;
  return (
    <Modal title="File changed outside Lazuli" narrow onCancel={() => {}}>
      <div className="body">
        <p>
          “{name}” was edited in another program while you were writing, and both edits touch the
          same lines.
        </p>
        <p>Pick the version to keep. The other is saved as a snapshot, so nothing is lost.</p>
        {state.outsideError ? (
          <p className="err" role="alert">
            {errorText(state.outsideError)}
          </p>
        ) : null}
      </div>
      <div className="btns">
        <button
          type="button"
          className="btn secondary"
          disabled={state.working}
          onClick={() => void controller.outside.resolve("UseDisk")}
        >
          Use the outside version
        </button>
        <button
          type="button"
          className="btn primary"
          data-autofocus
          disabled={state.working}
          onClick={() => void controller.outside.resolve("KeepMine")}
        >
          Keep mine
        </button>
      </div>
    </Modal>
  );
}

/** The pane for an open Document whose file is gone. Recreate file writes the text back. */
export function MissingDocument({
  controller,
  name,
  state,
}: {
  controller: EditorController;
  name: string;
  state: Snapshot;
}) {
  return (
    <div className="empty-state" data-empty="missing">
      <Icon name="file-question" size={28} />
      <p className="empty-title">{name} is missing</p>
      <p className="empty-hint">
        The file was moved or deleted outside Lazuli. Recreate it to keep writing. Your text is
        kept.
      </p>
      {state.outsideError ? (
        <p className="err" role="alert">
          {errorText(state.outsideError)}
        </p>
      ) : null}
      <button
        type="button"
        className="btn primary"
        disabled={state.working}
        onClick={() => void controller.outside.recreate()}
      >
        Recreate file
      </button>
    </div>
  );
}
