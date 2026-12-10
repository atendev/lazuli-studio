import type { CoreErrorDto, OpenFailureDto } from "./bindings";
import { Modal } from "./Modal";

type Wording = { title: string; body: string };

/** The title and sentence for each way a Project can fail to open. */
export function wordingFor(error: CoreErrorDto): Wording {
  switch (error.kind) {
    case "NotAProject":
      return {
        title: "This folder isn’t a Lazuli project",
        body: "It has no .lazuli folder. Choose the folder that holds your project, or make a new project.",
      };
    case "Damaged":
      return {
        title: "Lazuli can’t read this project",
        body: "A file Lazuli needs, project.json or binder.json, is damaged. Your Documents are untouched. Restore the file from a backup or your sync history, then open the project again.",
      };
    case "FormatTooNew":
      return {
        title: "This project needs a newer Lazuli",
        body: "It was saved by a newer version of Lazuli. Update Lazuli to open it. Nothing was changed.",
      };
    case "Io":
      return {
        title: "Lazuli couldn’t open this project",
        body: `The folder could not be read: ${error.message}`,
      };
    default:
      return {
        title: "Lazuli couldn’t open this project",
        body: "Something went wrong while opening it. Nothing was changed.",
      };
  }
}

/** The open failed dialog. It names the folder and has one OK button. */
export function OpenFailedDialog({
  failure,
  onClose,
}: {
  failure: OpenFailureDto;
  onClose: () => void;
}) {
  const { title, body } = wordingFor(failure.error);
  return (
    <Modal title={title} narrow onCancel={onClose}>
      <p className="pth">
        <code>{failure.path}</code>
      </p>
      <p className="body">{body}</p>
      <div className="btns">
        <button type="button" className="btn primary" onClick={onClose}>
          OK
        </button>
      </div>
    </Modal>
  );
}

/** A menu action failed. One message and one OK button. */
export function ActionFailedDialog({
  error,
  onClose,
}: {
  error: CoreErrorDto;
  onClose: () => void;
}) {
  const detail = error.kind === "Io" ? error.message : null;
  return (
    <Modal title="That didn’t work" narrow onCancel={onClose}>
      <p className="body">
        Lazuli couldn’t finish the action. Nothing was changed.
        {detail ? ` ${detail}` : ""}
      </p>
      <div className="btns">
        <button type="button" className="btn primary" onClick={onClose}>
          OK
        </button>
      </div>
    </Modal>
  );
}
