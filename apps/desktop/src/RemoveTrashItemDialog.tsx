import { Modal } from "./Modal";

/** Remove one Item from the Trash, asked in the window. Focus starts on Cancel. */
export function RemoveTrashItemDialog({
  project,
  title,
  working,
  onCancel,
  onConfirm,
}: {
  project: string;
  title: string;
  working: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title="Remove this item?" narrow onCancel={onCancel}>
      <div className="body">
        <p>
          Move “{title}” from “{project}” to your system trash? You can restore it from there.
        </p>
      </div>
      <div className="btns">
        <button type="button" className="btn secondary" data-autofocus onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn danger" disabled={working} onClick={onConfirm}>
          Move to system trash
        </button>
      </div>
    </Modal>
  );
}
