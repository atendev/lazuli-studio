import type { CoreErrorDto } from "./bindings";
import { Modal } from "./Modal";

/** The title and sentence for each way an outside edit can leave project.json unusable. */
export function noticeFor(error: CoreErrorDto): { title: string; body: string } {
  if (error.kind === "FormatTooNew") {
    return {
      title: "project.json was saved by a newer Lazuli",
      body: "Another program changed project.json to a format this version can’t read. Lazuli is still using the labels and statuses it had open, and nothing was changed. Update Lazuli, then open the project again.",
    };
  }
  return {
    title: "project.json can’t be read",
    body: "Another program changed project.json and Lazuli can’t read it. Lazuli is still using the labels and statuses it had open. Your Documents are untouched. Restore the file from a backup or your sync history.",
  };
}

/** Shown over the Project window when project.json was edited from outside into something unusable. */
export function ProjectFileNotice({
  error,
  onClose,
}: {
  error: CoreErrorDto;
  onClose: () => void;
}) {
  const { title, body } = noticeFor(error);
  return (
    <Modal title={title} narrow onCancel={onClose}>
      <p className="body">{body}</p>
      <div className="btns">
        <button type="button" className="btn primary" onClick={onClose}>
          OK
        </button>
      </div>
    </Modal>
  );
}
