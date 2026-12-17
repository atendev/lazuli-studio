import type { OpenedDto, ResolveChoiceDto, ResolveOutcomeDto, SnapshotReasonDto } from "./bindings";
import { BusyTracker } from "./busyTracker";

/** What the outside-change logic needs from the editor controller. */
export type OutsideHost = {
  currentId(): string | null;
  /** The hash of the bytes the editor is clean against. */
  baseHash(): string;
  isDirty(): boolean;
  isSaving(): boolean;
  /** The editor text now. */
  text(): string;
  /** Replaces the text with the disk text, out of undo history, the cursor mapped, and moves the base. */
  applyDisk(text: string, hash: string): void;
  /** Moves the base to `text` and `hash` and leaves the editor text alone. A dirty editor schedules a save. */
  moveBase(text: string, hash: string): void;
  /** Saves now. The core merges, or reports a conflict. */
  save(): Promise<void>;
  /** Stops the pending auto-save timers. */
  clearTimers(): void;
  publish(): void;
};

/** The core calls the outside-change logic makes. */
export type OutsideApi = {
  resolve: (
    id: string,
    diskHash: string,
    mineText: string,
    choice: ResolveChoiceDto,
  ) => Promise<ResolveOutcomeDto>;
  recreate: (id: string) => Promise<OpenedDto>;
  snapshot: (id: string, text: string, reason: SnapshotReasonDto) => Promise<unknown>;
};

/** The outside side of an open File changed outside Lazuli dialog. */
export type ConflictState = { diskText: string; diskHash: string };

type Waiting = { id: string; text: string; hash: string };

/** Decides what an outside change to the open Document does to the editor. */
export class OutsideChange {
  private waiting: Waiting | null = null;
  private resolving = false;
  private recreating = false;
  private snapshotted = false;
  /** Bumped when the open Document changes, so a call still running for the old one stands down. */
  private epoch = 0;
  /** Set while the File changed outside Lazuli dialog is open. There is never more than one. */
  conflict: ConflictState | null = null;
  /** True while the open Document's file is gone. */
  missing = false;
  /** The last error from resolving or recreating, shown in the dialog or the empty state. */
  error: unknown = null;
  readonly busy = new BusyTracker(() => this.settleWaiting());

  constructor(
    private readonly host: OutsideHost,
    private readonly api: OutsideApi,
  ) {}

  /** True while a resolve or recreate call is running. */
  get working(): boolean {
    return this.resolving || this.recreating;
  }

  /** The `document_changed` event. */
  changed(id: string, text: string, hash: string) {
    if (id !== this.host.currentId()) return;
    if (this.conflict) {
      if (hash !== this.conflict.diskHash) {
        this.conflict = { diskText: text, diskHash: hash };
        this.host.publish();
      }
      return;
    }
    if (this.missing) {
      this.clearMissing();
      this.host.publish();
      if (hash === this.host.baseHash()) {
        if (this.host.isDirty()) this.host.save().catch(() => {});
        return;
      }
    } else if (hash === this.host.baseHash()) {
      this.waiting = null;
      return;
    }
    this.waiting = { id, text, hash };
    this.settleWaiting();
  }

  /** The save found the same lines changed on disk and in the editor. */
  openConflict(diskText: string, diskHash: string) {
    this.conflict = { diskText, diskHash };
    this.waiting = null;
    this.error = null;
    this.host.clearTimers();
    this.host.publish();
  }

  /** A choice in the dialog. Both choices send the last disk hash the dialog showed. */
  async resolve(choice: ResolveChoiceDto) {
    const shown = this.conflict;
    const id = this.host.currentId();
    if (!shown || !id || this.resolving) return;
    await this.guarded(
      "resolving",
      id,
      () => this.api.resolve(id, shown.diskHash, this.host.text(), choice),
      (outcome) => {
        switch (outcome.result) {
          case "Resolved":
            this.conflict = null;
            if (choice === "UseDisk") this.host.applyDisk(outcome.text, outcome.hash);
            else this.host.moveBase(outcome.text, outcome.hash);
            break;
          case "Conflict":
            this.conflict = { diskText: outcome.diskText, diskHash: outcome.diskHash };
            break;
          case "Missing":
            this.markMissing();
            return;
        }
        this.host.publish();
      },
    );
  }

  /** The file is gone. A dirty editor keeps its text and snapshots it once. */
  markMissing() {
    const id = this.host.currentId();
    if (!id) return;
    this.missing = true;
    this.conflict = null;
    this.waiting = null;
    this.host.clearTimers();
    this.host.publish();
    if (this.host.isDirty() && !this.snapshotted) {
      this.snapshotted = true;
      this.api.snapshot(id, this.host.text(), "Deleted").catch((error) => {
        this.snapshotted = false;
        if (this.host.currentId() === id) {
          this.error = error;
          this.host.publish();
        }
      });
    }
  }

  /** Recreate file: the core writes its last text back. A dirty editor keeps its text and saves it. */
  async recreate() {
    const id = this.host.currentId();
    if (!id || !this.missing || this.recreating) return;
    await this.guarded(
      "recreating",
      id,
      () => this.api.recreate(id),
      (opened) => {
        const dirty = this.host.isDirty();
        this.clearMissing();
        if (dirty) this.host.moveBase(opened.text, opened.hash);
        else this.host.applyDisk(opened.text, opened.hash);
        this.host.publish();
      },
    );
  }

  /**
   * Runs one core call for the open Document `id`. A call that finishes after the Document changed
   * stands down. A failure is kept in `error` only while `id` is still open.
   */
  private async guarded<T>(
    kind: "resolving" | "recreating",
    id: string,
    call: () => Promise<T>,
    onOk: (value: T) => void,
  ) {
    this[kind] = true;
    this.error = null;
    const epoch = this.epoch;
    this.host.publish();
    let value: T;
    try {
      value = await call();
    } catch (error) {
      if (epoch !== this.epoch) return;
      this[kind] = false;
      if (this.host.currentId() === id) {
        this.error = error;
        this.host.publish();
      }
      return;
    }
    if (epoch !== this.epoch) return;
    this[kind] = false;
    if (this.host.currentId() !== id) return;
    onOk(value);
  }

  private clearMissing() {
    this.missing = false;
    this.snapshotted = false;
    this.error = null;
  }

  /** Runs the waiting reload once nothing blocks it. Called again when the block ends. */
  settleWaiting() {
    const next = this.waiting;
    if (!next) return;
    if (next.id !== this.host.currentId()) {
      this.waiting = null;
      return;
    }
    if (this.busy.active || this.host.isSaving() || this.conflict) return;
    this.waiting = null;
    if (next.hash === this.host.baseHash()) return;
    if (this.host.isDirty()) this.host.save().catch(() => {});
    else this.host.applyDisk(next.text, next.hash);
  }

  /** The open Document changed: nothing waiting, open or missing belongs to the new one. */
  reset() {
    this.epoch++;
    this.waiting = null;
    this.conflict = null;
    this.resolving = false;
    this.recreating = false;
    this.clearMissing();
  }

  dispose() {
    this.busy.dispose();
  }
}
