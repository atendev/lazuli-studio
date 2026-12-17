import { commands, events } from "./bindings";
import type { EditorController, Snapshot } from "./editorController";
import { useEvent } from "./hooks";
import { Modal } from "./Modal";

/** A close or quit that got no answer in time shows the dialog, since the save may be stuck. */
export function useFailureEvents(controller: EditorController) {
  useEvent(events.flushTimedOut, () => {
    controller.failure.closeStopped(true);
  });
}

/**
 * Answers `flush_request` for a close or quit: saves the open Document, stops on a failure, writes
 * the window state with `writeState`, then tells the core.
 */
export function useCloseFlush(controller: EditorController, writeState: () => Promise<void>) {
  useEvent(events.flushRequest, ({ token }) => {
    void (async () => {
      let ok = true;
      try {
        await controller.saveNow();
      } catch {
        ok = false;
        controller.failure.closeStopped(false);
      }
      await writeState();
      await commands.flushDone(token, ok).catch(() => {});
    })();
  });
}

/**
 * Save failed: Retry and Save a copy…, and Close anyway when a close or quit stopped on the failure.
 * Escape and Keep editing shut it. It opens once per failure, so auto-save retrying never reopens it.
 */
export function SaveFailedLayer({
  controller,
  name,
  state,
}: {
  controller: EditorController;
  name: string;
  state: Snapshot;
}) {
  const failure = state.failure;
  if (!failure) return null;
  const { closing, noRescue, working, error, copiedTo } = failure;
  const f = controller.failure;
  return (
    <Modal title="Save failed" narrow onCancel={() => f.dismiss()}>
      <div className="body">
        {noRescue ? (
          <p>Lazuli couldn’t save “{name}” or keep a snapshot of it, so the window stays open.</p>
        ) : closing ? (
          <p>Lazuli couldn’t save “{name}”, so the window is still open.</p>
        ) : (
          <p>Lazuli couldn’t save “{name}”. Your text is still here, and auto-save keeps trying.</p>
        )}
        {closing && !noRescue ? (
          <p className="fine">Close anyway keeps your text as a snapshot, then closes.</p>
        ) : null}
        {noRescue ? (
          <p className="err" role="alert">
            Save a copy somewhere else, or try again.
          </p>
        ) : null}
        {copiedTo ? <p className="pth">A copy is saved at {copiedTo}.</p> : null}
        {error ? (
          <p className="err" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <div className="btns">
        {closing && !noRescue ? (
          <button
            type="button"
            className="btn secondary danger"
            disabled={working}
            onClick={() => void f.closeAnyway()}
          >
            Close anyway
          </button>
        ) : null}
        <span className="sp" />
        <button type="button" className="btn ghost" disabled={working} onClick={() => f.dismiss()}>
          Keep editing
        </button>
        <button
          type="button"
          className="btn secondary"
          disabled={working}
          onClick={() => void f.saveCopy(name)}
        >
          Save a copy…
        </button>
        <button
          type="button"
          className="btn primary"
          data-autofocus
          disabled={working}
          onClick={() => void f.retry()}
        >
          Retry
        </button>
      </div>
    </Modal>
  );
}
