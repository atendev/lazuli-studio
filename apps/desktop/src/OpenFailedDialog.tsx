import type { CoreErrorDto, OpenFailureDto } from "./bindings";
import { FailureDetail } from "./FailureDetail";
import { Modal } from "./Modal";

type Wording = { title: string; body: string; detail?: string };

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
        body: "Lazuli couldn’t read the folder.",
        detail: error.message,
      };
    default:
      return {
        title: "Lazuli couldn’t open this project",
        body: "Something went wrong while opening it. Nothing was changed.",
      };
  }
}

/** The open failed dialog. What happened comes first, then the folder with Copy path, then the reason. */
export function OpenFailedDialog({
  failure,
  onClose,
  onChooseAnother,
}: {
  failure: OpenFailureDto;
  onClose: () => void;
  onChooseAnother?: () => void;
}) {
  const { title, body, detail } = wordingFor(failure.error);
  return (
    <Modal title={title} narrow onCancel={onClose}>
      <div className="body">
        <p>{body}</p>
        <FailureDetail label="Folder" text={failure.path} copyLabel="Copy path" />
        {detail ? (
          <FailureDetail label="Reason" text={detail} copyLabel="Copy reason" danger />
        ) : null}
      </div>
      <div className="btns">
        {onChooseAnother ? (
          <button type="button" className="btn secondary" onClick={onChooseAnother}>
            Open another project…
          </button>
        ) : null}
        <span className="sp" />
        <button type="button" className="btn primary" data-autofocus onClick={onClose}>
          OK
        </button>
      </div>
    </Modal>
  );
}

/** A menu action failed. Names the action when it is known, then shows the reason on its own line. */
export function ActionFailedDialog({
  error,
  action,
  onClose,
}: {
  error: CoreErrorDto;
  action?: string;
  onClose: () => void;
}) {
  const detail = error.kind === "Io" ? error.message : null;
  return (
    <Modal title={action ?? "That didn’t work"} narrow onCancel={onClose}>
      <div className="body">
        <p>Lazuli couldn’t finish the action.</p>
        {detail ? (
          <FailureDetail label="Reason" text={detail} copyLabel="Copy reason" danger />
        ) : null}
      </div>
      <div className="btns">
        <button type="button" className="btn primary" onClick={onClose}>
          OK
        </button>
      </div>
    </Modal>
  );
}
