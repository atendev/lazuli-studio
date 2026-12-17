import type { CoreErrorDto } from "./bindings";
import { FailureDetail } from "./FailureDetail";
import { Modal } from "./Modal";

/** The title and sentence for each way an outside edit can leave the Project's settings file unusable. */
export function noticeFor(error: CoreErrorDto, name: string): { title: string; body: string } {
  if (error.kind === "FormatTooNew") {
    return {
      title: "This project’s settings are from a newer Lazuli",
      body: `Another program changed the settings file of “${name}” to a format this version can’t read. Lazuli is still using the labels and statuses it had open, and nothing was changed. Update Lazuli, then open the project again.`,
    };
  }
  return {
    title: "This project’s settings file changed",
    body: `Another program changed the settings file of “${name}”, and Lazuli can’t read it. Lazuli is still using the labels and statuses it had open. Your Documents are untouched. Restore the file from a backup or your sync history.`,
  };
}

/** Shown over the Project window when the settings file was edited from outside into something unusable. Names the Project. */
export function ProjectFileNotice({
  error,
  project,
  onClose,
}: {
  error: CoreErrorDto;
  project: { name: string; path: string } | null;
  onClose: () => void;
}) {
  const { title, body } = noticeFor(error, project?.name ?? "this project");
  return (
    <Modal title={title} narrow onCancel={onClose}>
      <div className="body">
        <p>{body}</p>
        {project ? (
          <FailureDetail label="Project folder" text={project.path} copyLabel="Copy path" />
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
