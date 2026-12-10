import { ChangeSet } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

/** The smallest single change that turns `from` into `to`. */
export function diffChange(from: string, to: string) {
  let start = 0;
  const max = Math.min(from.length, to.length);
  while (start < max && from.charCodeAt(start) === to.charCodeAt(start)) start++;
  let endFrom = from.length;
  let endTo = to.length;
  while (
    endFrom > start &&
    endTo > start &&
    from.charCodeAt(endFrom - 1) === to.charCodeAt(endTo - 1)
  ) {
    endFrom--;
    endTo--;
  }
  return { from: start, to: endFrom, insert: to.slice(start, endTo) };
}

/**
 * A `Merged` save result, moved onto the editor text that kept changing while the save ran.
 * `sent` turns `sentText` into the current text. The result applies to the current text and
 * leaves it equal to the merged text plus whatever was typed since.
 */
export function rebaseMerged(sentText: string, sent: ChangeSet, merged: string): ChangeSet {
  const toMerged = ChangeSet.of(diffChange(sentText, merged), sentText.length);
  return toMerged.map(sent);
}

/** Tracks an IME composition or a mouse drag, the two moments a reload must wait for. */
export class BusyTracker {
  private composing = false;
  private dragging = false;
  private readonly stopDrag = () => {
    document.removeEventListener("mouseup", this.stopDrag, true);
    this.dragging = false;
    this.release();
  };

  constructor(private readonly onIdle: () => void) {}

  get active(): boolean {
    return this.composing || this.dragging;
  }

  /** The editor extension that feeds this tracker. */
  extension() {
    return EditorView.domEventHandlers({
      compositionstart: () => {
        this.composing = true;
        return false;
      },
      compositionend: () => {
        // CodeMirror reads the composed text after this event, so let it finish first.
        setTimeout(() => {
          this.composing = false;
          this.release();
        }, 0);
        return false;
      },
      mousedown: (event) => {
        if (event.button === 0) {
          this.dragging = true;
          document.addEventListener("mouseup", this.stopDrag, true);
        }
        return false;
      },
    });
  }

  private release() {
    if (!this.active) this.onIdle();
  }

  dispose() {
    document.removeEventListener("mouseup", this.stopDrag, true);
  }
}

/** What the outside-change logic needs from the editor controller. */
export type OutsideHost = {
  currentId(): string | null;
  /** The hash of the bytes the editor is clean against. */
  baseHash(): string;
  isDirty(): boolean;
  isSaving(): boolean;
  /** Replaces the text with the disk text, out of undo history, the cursor mapped, and moves the base. */
  applyDisk(text: string, hash: string): void;
  /** Saves now. The core merges, or reports a conflict. */
  save(): Promise<void>;
};

type Waiting = { id: string; text: string; hash: string };

/** Decides what an outside change to the open Document does to the editor. */
export class OutsideChange {
  private waiting: Waiting | null = null;
  readonly busy = new BusyTracker(() => this.settleWaiting());

  constructor(private readonly host: OutsideHost) {}

  /** The `document_changed` event. */
  changed(id: string, text: string, hash: string) {
    if (id !== this.host.currentId()) return;
    if (hash === this.host.baseHash()) {
      this.waiting = null;
      return;
    }
    this.waiting = { id, text, hash };
    this.settleWaiting();
  }

  /** Runs the waiting reload once nothing blocks it. Called again when the block ends. */
  settleWaiting() {
    const next = this.waiting;
    if (!next) return;
    if (next.id !== this.host.currentId()) {
      this.waiting = null;
      return;
    }
    if (this.busy.active || this.host.isSaving()) return;
    this.waiting = null;
    if (next.hash === this.host.baseHash()) return;
    if (this.host.isDirty()) this.host.save().catch(() => {});
    else this.host.applyDisk(next.text, next.hash);
  }

  /** The open Document changed: nothing waiting belongs to the new one. */
  reset() {
    this.waiting = null;
  }

  dispose() {
    this.busy.dispose();
  }
}
