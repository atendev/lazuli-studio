import { Modal } from "./Modal";

/** Empty Trash, asked in the window: names the Project and how many Items go. Focus starts on Cancel. */
export function EmptyTrashDialog({
  project,
  count,
  working,
  onCancel,
  onConfirm,
}: {
  project: string;
  count: number;
  working: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title="Empty the Trash?" narrow onCancel={onCancel}>
      <div className="body">
        <p>
          {count === 1 ? "1 item" : `${count} items`} in the Trash of “{project}” will move to your
          system trash, so you can still restore them there.
        </p>
        <p className="fine">Lazuli can’t undo this.</p>
      </div>
      <div className="btns">
        <button type="button" className="btn secondary" data-autofocus onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="btn danger"
          disabled={working || count === 0}
          onClick={onConfirm}
        >
          Empty Trash
        </button>
      </div>
    </Modal>
  );
}
