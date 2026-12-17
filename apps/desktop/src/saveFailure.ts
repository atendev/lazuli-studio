import type { SnapshotReasonDto } from "./bindings";
import { coreErrorOf } from "./coreError";

/** The raw reason a call failed, for the Details block. */
export function detailOf(error: unknown): string | null {
  const core = coreErrorOf(error);
  if (core) return core.kind === "Io" ? core.message : core.kind;
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : null;
}

/** The window calls the Save failed dialog needs besides the Document calls. */
export type FailureApi = {
  /** The native Save a copy file dialog. Null when the writer cancels. */
  chooseSavePath: (defaultName: string) => Promise<string | null>;
  saveCopy: (text: string, destPath: string) => Promise<unknown>;
  /** Shows the file Save a copy last wrote in the system file manager. */
  revealCopy: () => Promise<unknown>;
  /** Closes this window without a flush. Only Close anyway calls it, after its snapshot is written. */
  closeWindow: () => Promise<unknown>;
};

/** What the dialog shows. A new object replaces it on every change. */
export type FailureView = {
  /** A close or quit stopped on this failure, so Close anyway is offered. */
  closing: boolean;
  /** The snapshot failed too, so Close anyway is gone. */
  noRescue: boolean;
  working: boolean;
  /** What the last Retry, Save a copy or Close anyway got wrong. */
  error: string | null;
  /** The raw reason behind the last failure, shown under Details with a Copy details button. */
  detail: string | null;
  /** Where Save a copy last wrote. */
  copiedTo: string | null;
};

type Host = {
  currentId: () => string | null;
  text: () => string;
  /** True while the open Document's last save failed. */
  saveFailed: () => boolean;
  /** Saves the open Document now. Rejects when the save fails. */
  retry: () => Promise<void>;
  snapshot: (id: string, text: string, reason: SnapshotReasonDto) => Promise<unknown>;
  publish: () => void;
};

const SHUT: Omit<FailureView, "closing"> = {
  noRescue: false,
  working: false,
  error: null,
  detail: null,
  copiedTo: null,
};

const NO_API: FailureApi = {
  chooseSavePath: () => Promise.reject(new Error("unavailable")),
  saveCopy: () => Promise.reject(new Error("unavailable")),
  revealCopy: () => Promise.reject(new Error("unavailable")),
  closeWindow: () => Promise.reject(new Error("unavailable")),
};

/**
 * The Save failed dialog's state. It opens once per failure streak: after a failed save it stays
 * shut until a save works and a later one fails. A stopped close or quit opens it again, with
 * Close anyway.
 */
export class SaveFailure {
  private alerted = false;
  private shown: FailureView | null = null;
  private epoch = 0;
  private leaving = false;

  constructor(
    private readonly host: Host,
    private readonly api: FailureApi = NO_API,
  ) {}

  /** The dialog's state, or null while it is shut. */
  get view(): FailureView | null {
    return this.shown;
  }

  /** A save failed. The dialog opens unless it already showed for this streak. */
  failed(error?: unknown) {
    if (this.alerted) return;
    this.alerted = true;
    this.show({ ...SHUT, closing: false, detail: detailOf(error) });
  }

  /** A save worked, so the next failure is a new one. */
  succeeded() {
    if (!this.alerted && !this.shown) return;
    this.clear();
  }

  /** The Document went away. */
  reset() {
    this.epoch++;
    this.clear();
  }

  /**
   * A close or quit stopped because the flush failed (`timedOut` false) or got no answer (true).
   * A flush that stopped on a conflict is the File changed outside Lazuli dialog's business.
   */
  closeStopped(timedOut: boolean) {
    if (!this.host.currentId()) return;
    if (!timedOut && !this.host.saveFailed()) return;
    this.alerted = true;
    this.show({
      closing: true,
      noRescue: false,
      working: this.shown?.working ?? false,
      error: null,
      detail: this.shown?.detail ?? null,
      copiedTo: this.shown?.copiedTo ?? null,
    });
  }

  /** Escape or Keep editing: the dialog shuts and the status bar still says Not saved. */
  dismiss() {
    if (this.leaving) return;
    this.epoch++;
    this.show(null);
  }

  async retry() {
    const epoch = this.begin();
    try {
      await this.host.retry();
    } catch (error) {
      if (epoch === this.epoch) {
        this.patch({
          error: "Still can’t save. Lazuli will keep trying.",
          detail: detailOf(error),
        });
      }
    }
    this.end(epoch);
  }

  async saveCopy(defaultName: string) {
    const epoch = this.begin();
    try {
      const dest = await this.api.chooseSavePath(defaultName);
      if (dest !== null) {
        await this.api.saveCopy(this.host.text(), dest);
        if (epoch === this.epoch) this.patch({ copiedTo: dest });
      }
    } catch (error) {
      if (epoch === this.epoch) {
        this.patch({
          error: "Lazuli couldn’t write the copy. Pick another place.",
          detail: detailOf(error),
        });
      }
    }
    this.end(epoch);
  }

  async showCopy() {
    try {
      await this.api.revealCopy();
    } catch (error) {
      this.patch({
        error: "Lazuli couldn’t open the folder. The copy is still saved.",
        detail: detailOf(error),
      });
    }
  }

  /** Keeps the text as a snapshot and closes the window once the snapshot is written. */
  async closeAnyway() {
    const id = this.host.currentId();
    if (!id || !this.shown?.closing || this.shown.noRescue) return;
    const text = this.host.text();
    const epoch = this.begin();
    this.leaving = true;
    try {
      await this.host.snapshot(id, text, "CloseAnyway");
    } catch (error) {
      if (epoch === this.epoch) this.patch({ noRescue: true, detail: detailOf(error) });
      this.end(epoch);
      return;
    }
    try {
      await this.api.closeWindow();
    } catch (error) {
      if (epoch === this.epoch) {
        this.patch({
          error: "Lazuli couldn’t close the window. Your text is kept.",
          detail: detailOf(error),
        });
      }
    }
    this.end(epoch);
  }

  private begin(): number {
    this.patch({ working: true, error: null });
    return this.epoch;
  }

  private end(epoch: number) {
    if (epoch !== this.epoch) return;
    this.leaving = false;
    this.patch({ working: false });
  }

  private clear() {
    this.leaving = false;
    this.alerted = false;
    this.show(null);
  }

  private patch(change: Partial<FailureView>) {
    if (!this.shown) return;
    this.show({ ...this.shown, ...change });
  }

  private show(view: FailureView | null) {
    this.shown = view;
    this.host.publish();
  }
}
