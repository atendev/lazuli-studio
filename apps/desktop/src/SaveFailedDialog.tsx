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
 * Save failed: Retry, a Save a copy… link, and Close anyway when a close or quit stopped on the failure.
 * Escape and Keep editing shut it, even while a Retry or copy runs. It opens once per failure, so auto-save retrying never reopens it.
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
  const { closing, noRescue, working, error, detail, copiedTo } = failure;
  const f = controller.failure;
  return (
    <Modal title="Save failed" onCancel={() => f.dismiss()}>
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
        {error ? (
          <p className="err" role="alert">
            {error}
          </p>
        ) : null}
        {detail ? (
          <div className="details">
            <div className="details-head">
              <span>Details</span>
              <button
                type="button"
                className="btn ghost small"
                onClick={() => void navigator.clipboard?.writeText(detail).catch(() => {})}
              >
                Copy details
              </button>
            </div>
            <p className="details-text">{detail}</p>
          </div>
        ) : null}
        {copiedTo ? (
          <p className="pth">
            A copy is saved at
            <br />
            <span className="mono">{copiedTo}</span>
            <button type="button" className="btn ghost small" onClick={() => void f.showCopy()}>
              Show in folder
            </button>
          </p>
        ) : null}
        <button
          type="button"
          className="btn ghost small copy-link"
          disabled={working}
          onClick={() => void f.saveCopy(name)}
        >
          Save a copy…
        </button>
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
        <button type="button" className="btn ghost" onClick={() => f.dismiss()}>
          Keep editing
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
