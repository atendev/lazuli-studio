import { Modal } from "./Modal";

/** Empty Trash, asked in the window: one sentence that names the Project and the count. Focus starts on Cancel. */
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
  const items = count === 1 ? "1 item" : `${count} items`;
  return (
    <Modal title="Empty the Trash?" narrow onCancel={onCancel}>
      <div className="body">
        <p>
          Move {items} from “{project}” to your system trash? You can restore{" "}
          {count === 1 ? "it" : "them"} from there.
        </p>
      </div>
      <div className="btns">
        <button type="button" className="btn secondary" data-autofocus onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn danger" disabled={working} onClick={onConfirm}>
          Move {items} to system trash
        </button>
      </div>
    </Modal>
  );
}
