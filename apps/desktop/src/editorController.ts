import { history, historyKeymap, redo, undo } from "@codemirror/commands";
import { ChangeSet, EditorState, type Extension, type Text, Transaction } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import type {
  CoreErrorDto,
  OpenedDto,
  ResolveChoiceDto,
  ResolveOutcomeDto,
  SaveOutcomeDto,
  SnapshotReasonDto,
} from "./bindings";
import { coreErrorOf } from "./coreError";
import { findExtensions, openFind } from "./findPanel";
import { formatting } from "./formatting";
import { imeUndo } from "./imeUndo";
import { livePreview } from "./livePreview";
import { editingKeymap } from "./nativeEditing";
import { OutsideChange } from "./outsideChange";
import { type FailureApi, type FailureView, SaveFailure } from "./saveFailure";
import { stopScrollGlide } from "./scrollGlide";
import { diffChange, rebaseMerged } from "./textDiff";
import { countWords } from "./wordCount";

/** What the status bar says, from the core architecture's save model. */
export type SaveState = "saved" | "edited" | "saving" | "failed" | "conflict";

/** The core calls the editor needs. The window passes the generated `commands`. */
export type DocumentApi = {
  open: (id: string) => Promise<OpenedDto>;
  save: (id: string, baseHash: string, text: string) => Promise<SaveOutcomeDto>;
  close: () => Promise<unknown>;
  resolve: (
    id: string,
    diskHash: string,
    mineText: string,
    choice: ResolveChoiceDto,
  ) => Promise<ResolveOutcomeDto>;
  recreate: (id: string) => Promise<OpenedDto>;
  snapshot: (id: string, text: string, reason: SnapshotReasonDto) => Promise<unknown>;
};

export const SAVE_DELAY_MS = 1000;
export const SAVE_MAX_WAIT_MS = 10_000;
export const SAVING_SHOWN_AFTER_MS = 300;
export const RETRY_AFTER_FAILURE_MS = 10_000;

export type Snapshot = {
  /** The open Document, or null when the pane shows an empty state. */
  id: string | null;
  saveState: SaveState;
  words: number;
  /** The core error of the last failed save, or null when it was another kind of error. */
  error: CoreErrorDto | null;
  /** The File changed outside Lazuli dialog is open. */
  conflict: boolean;
  /** The open Document's file is gone. */
  missing: boolean;
  /** A resolve or recreate call is running. */
  working: boolean;
  /** The error of the last failed resolve or recreate. */
  outsideError: unknown;
  /** The Save failed dialog, or null while it is shut. */
  failure: FailureView | null;
};

const NO_DOC: Snapshot = {
  id: null,
  saveState: "saved",
  words: 0,
  error: null,
  conflict: false,
  missing: false,
  working: false,
  outsideError: null,
  failure: null,
};

type Entry = {
  state: EditorState;
  /** The text the core last read or wrote. A cached state is always clean against it. */
  savedText: string;
  /** The hash of that text's file bytes. */
  hash: string;
};

/**
 * Holds one `EditorState` per Document, saves the open one and reports the save state.
 * It owns the single `EditorView`; `show` swaps the state into it.
 */
export class EditorController {
  private view: EditorView | null = null;
  private readonly cache = new Map<string, Entry>();
  private current: { id: string; entry: Entry } | null = null;
  private want: string | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private inFlight: Promise<boolean> | null = null;
  private dirtyMemo: { doc: Text; saved: string; value: boolean } | null = null;
  private showSaving = false;
  private failed = false;
  private error: unknown = null;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private maxWait: ReturnType<typeof setTimeout> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private savingTimer: ReturnType<typeof setTimeout> | null = null;
  /** The changes since the save in flight was sent, or null when none is. */
  private sent: { text: string; changes: ChangeSet } | null = null;
  readonly outside: OutsideChange;
  readonly failure: SaveFailure;
  private listeners = new Set<() => void>();
  private snap: Snapshot = NO_DOC;
  private readonly extensions: Extension[];

  constructor(
    private readonly api: DocumentApi,
    extra: Extension[] = [],
    failureApi?: FailureApi,
  ) {
    this.outside = new OutsideChange(
      {
        currentId: () => this.current?.id ?? null,
        baseHash: () => this.current?.entry.hash ?? "",
        isDirty: () => this.dirty(),
        isSaving: () => this.inFlight !== null,
        text: () => this.text(),
        applyDisk: (text, hash) => this.applyDiskText(text, hash),
        moveBase: (text, hash) => this.moveBase(text, hash),
        save: () => this.saveNow(),
        clearTimers: () => this.clearTimers(),
        publish: () => this.publish(),
      },
      api,
    );
    this.failure = new SaveFailure(
      {
        currentId: () => this.current?.id ?? null,
        text: () => this.text(),
        saveFailed: () => this.failed,
        retry: () => this.saveNow(),
        snapshot: (id, text, reason) => api.snapshot(id, text, reason),
        publish: () => this.publish(),
      },
      failureApi,
    );
    this.extensions = [
      history(),
      this.outside.busy.extension(),
      ...livePreview(),
      formatting(),
      EditorView.lineWrapping,
      stopScrollGlide,
      imeUndo(),
      ...findExtensions(),
      keymap.of([
        {
          key: "Mod-s",
          preventDefault: true,
          run: () => {
            this.saveNow().catch(() => {});
            return true;
          },
        },
        ...editingKeymap(),
        ...historyKeymap,
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) this.onDocChanged(update.changes);
      }),
      EditorView.domEventHandlers({
        blur: () => {
          this.saveNow().catch(() => {});
        },
      }),
      EditorView.contentAttributes.of({ "aria-label": "Document text", spellcheck: "true" }),
      ...extra,
    ];
  }

  /** Mounts the view in `parent` and returns the function that removes it. The Document stays open. */
  attach(parent: HTMLElement): () => void {
    const view = new EditorView({
      parent,
      state:
        this.current?.entry.state ?? EditorState.create({ doc: "", extensions: this.extensions }),
    });
    this.view = view;
    return () => {
      if (this.view !== view) return;
      this.cacheCurrent();
      view.destroy();
      this.view = null;
    };
  }

  /** Stops the timers when the window goes away. Unsaved text is the flush's job, not this one's. */
  dispose() {
    this.clearTimers();
    this.outside.dispose();
    if (this.savingTimer) clearTimeout(this.savingTimer);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snap;

  /** The one view while the pane is mounted. */
  getView(): EditorView | null {
    return this.view;
  }

  focus() {
    this.view?.focus();
  }

  /** Edit > Find and Edit > Replace open the find card on the find or the replace field. */
  openFind(replace: boolean) {
    if (this.view) openFind(this.view, replace);
  }

  undo() {
    if (this.view) undo(this.view);
  }

  redo() {
    if (this.view) redo(this.view);
  }

  /** The Document text as the writer sees it now. */
  text(): string {
    return this.current ? this.docText() : "";
  }

  /**
   * Saves the open Document first, then opens `id`. Resolves with the open result.
   * Rejects, leaving the open Document as it is, when its save fails.
   */
  show(id: string): Promise<{ ok: true } | { ok: false; error: unknown }> {
    this.want = id;
    return this.enqueue(() => this.doShow(id));
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.chain.then(task, task);
    this.chain = run.catch(() => {});
    return run;
  }

  private async doShow(id: string): Promise<{ ok: true } | { ok: false; error: unknown }> {
    // A newer request replaced this one while it waited.
    if (this.want !== id || this.current?.id === id) return { ok: true };
    await this.saveNow();
    let opened: OpenedDto;
    try {
      opened = await this.api.open(id);
    } catch (error) {
      this.detach();
      return { ok: false, error };
    }
    this.detach();
    const cached = this.cache.get(id);
    let entry: Entry;
    if (cached && cached.hash === opened.hash) {
      entry = cached;
    } else if (cached) {
      entry = this.reload(cached, opened);
    } else {
      entry = {
        state: EditorState.create({ doc: opened.text, extensions: this.extensions }),
        savedText: opened.text,
        hash: opened.hash,
      };
    }
    this.cache.set(id, entry);
    this.current = { id, entry };
    this.failed = false;
    this.error = null;
    this.view?.setState(entry.state);
    this.publish();
    return { ok: true };
  }

  /** Saves the open Document, then closes it in the core. The pane shows an empty state after. */
  close(): Promise<void> {
    this.want = null;
    return this.enqueue(async () => {
      if (!this.current || this.want !== null) return;
      await this.saveNow();
      this.detach();
      await this.api.close().catch(() => {});
    });
  }

  /** Writes the open Document now and resolves once it is on disk. Rejects when the save fails. */
  async saveNow() {
    this.clearTimers();
    await this.settle();
  }

  /** Applies a change that came from the disk. It never enters the undo history. */
  applyDiskText(text: string, hash: string) {
    const cur = this.current;
    if (!cur) return;
    this.setBase(cur, text, hash);
    this.edit(diffChange(this.docText(), text));
    this.cacheCurrent();
    this.publish();
  }

  /** Moves the base to what the core holds and keeps the editor text. A dirty editor saves against it. */
  private moveBase(text: string, hash: string) {
    const cur = this.current;
    if (!cur) return;
    this.setBase(cur, text, hash);
    this.cacheCurrent();
    if (this.dirty()) this.schedule();
    else this.clearTimers();
    this.publish();
  }

  private setBase(cur: { entry: Entry }, text: string, hash: string) {
    cur.entry.savedText = text;
    cur.entry.hash = hash;
  }

  /** Changes the text out of undo history, with or without a mounted view. */
  private edit(changes: ChangeSet | ReturnType<typeof diffChange>) {
    const cur = this.current;
    if (!cur) return;
    const spec = { changes, annotations: [Transaction.addToHistory.of(false)] };
    if (this.view) this.view.dispatch(spec);
    else cur.entry.state = cur.entry.state.update(spec).state;
  }

  private detach() {
    if (this.current) this.cacheCurrent();
    this.clearTimers();
    this.current = null;
    this.outside.reset();
    this.inFlight = null;
    this.showSaving = false;
    this.failed = false;
    this.error = null;
    this.failure.reset();
    this.view?.setState(EditorState.create({ doc: "", extensions: this.extensions }));
    this.publish();
  }

  private cacheCurrent() {
    if (this.current && this.view) {
      this.current.entry.state = this.view.state;
      this.cache.set(this.current.id, this.current.entry);
    }
  }

  /** The disk text replaces the cached text, out of history, with the cursor mapped through. */
  private reload(cached: Entry, opened: OpenedDto): Entry {
    const base = cached.state;
    const next = base.update({
      changes: diffChange(base.doc.toString(), opened.text),
      annotations: [Transaction.addToHistory.of(false)],
    }).state;
    return { state: next, savedText: opened.text, hash: opened.hash };
  }

  private docText(): string {
    return (this.view?.state ?? this.current?.entry.state)?.doc.toString() ?? "";
  }

  private dirty(): boolean {
    const cur = this.current;
    if (!cur) return false;
    const doc = (this.view?.state ?? cur.entry.state).doc;
    const saved = cur.entry.savedText;
    if (doc.length !== saved.length) return true;
    const memo = this.dirtyMemo;
    if (memo && memo.doc === doc && memo.saved === saved) return memo.value;
    const value = doc.toString() !== saved;
    this.dirtyMemo = { doc, saved, value };
    return value;
  }

  private onDocChanged(changes: ChangeSet) {
    const cur = this.current;
    if (!cur) return;
    if (this.sent) this.sent.changes = this.sent.changes.compose(changes);
    this.cacheCurrent();
    if (this.dirty()) this.schedule();
    else this.clearTimers();
    this.publish();
  }

  private get conflict(): boolean {
    return this.outside.conflict !== null;
  }

  private schedule() {
    if (this.conflict || this.outside.missing) return;
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => void this.autoSave(), SAVE_DELAY_MS);
    if (!this.maxWait) this.maxWait = setTimeout(() => void this.autoSave(), SAVE_MAX_WAIT_MS);
  }

  private clearTimers() {
    if (this.debounce) clearTimeout(this.debounce);
    if (this.maxWait) clearTimeout(this.maxWait);
    if (this.retry) clearTimeout(this.retry);
    this.debounce = this.maxWait = this.retry = null;
  }

  private async autoSave() {
    this.clearTimers();
    await this.settle().catch(() => {});
  }

  /** Runs saves until the Document is clean, or one fails. */
  private async settle() {
    for (;;) {
      while (this.inFlight) await this.inFlight;
      if (!this.current) return;
      if (this.outside.missing) return;
      if (this.conflict) throw new Error("conflict");
      if (!this.dirty()) {
        if (this.failed) {
          this.failed = false;
          this.error = null;
          this.failure.succeeded();
          this.publish();
        }
        return;
      }
      const run = this.runSave();
      this.inFlight = run;
      const ok = await run;
      if (this.inFlight === run) this.inFlight = null;
      // A reload that came while the save ran can go ahead now.
      queueMicrotask(() => this.outside.settleWaiting());
      if (!ok) throw this.error ?? new Error("save failed");
    }
  }

  private async runSave(): Promise<boolean> {
    const cur = this.current;
    if (!cur) return true;
    const text = this.docText();
    this.sent = { text, changes: ChangeSet.empty(text.length) };
    this.showSaving = false;
    if (this.savingTimer) clearTimeout(this.savingTimer);
    this.savingTimer = setTimeout(() => {
      this.showSaving = true;
      this.publish();
    }, SAVING_SHOWN_AFTER_MS);
    let outcome: SaveOutcomeDto;
    try {
      outcome = await this.api.save(cur.id, cur.entry.hash, text);
    } catch (error) {
      return this.fail(cur.id, error);
    } finally {
      if (this.savingTimer) clearTimeout(this.savingTimer);
      this.savingTimer = null;
      this.showSaving = false;
    }
    const sent = this.sent;
    this.sent = null;
    if (this.current?.id !== cur.id) return true;
    switch (outcome.result) {
      case "Saved":
      case "Unchanged":
        this.setBase(cur, text, outcome.hash);
        break;
      case "Merged":
        this.rebase(cur, sent, outcome.text, outcome.hash);
        break;
      case "Conflict":
        this.outside.openConflict(outcome.diskText, outcome.diskHash);
        break;
      case "Missing":
        this.outside.markMissing();
        break;
    }
    this.failed = false;
    this.error = null;
    this.failure.succeeded();
    if (this.dirty()) this.schedule();
    this.publish();
    return !this.conflict;
  }

  /**
   * The core merged an outside edit into the save and moved its base to the merged text.
   * What was typed during the save is mapped over that merge, so the next save keeps both.
   */
  private rebase(
    cur: { id: string; entry: Entry },
    sent: { text: string; changes: ChangeSet } | null,
    merged: string,
    hash: string,
  ) {
    this.setBase(cur, merged, hash);
    const changes = sent
      ? rebaseMerged(sent.text, sent.changes, merged)
      : diffChange(this.docText(), merged);
    this.edit(changes);
    this.cacheCurrent();
  }

  private fail(id: string, error: unknown): boolean {
    if (this.current?.id !== id) return false;
    this.failed = true;
    this.error = error;
    this.failure.failed(error);
    if (!this.retry) {
      this.retry = setTimeout(() => {
        this.retry = null;
        void this.autoSave();
      }, RETRY_AFTER_FAILURE_MS);
    }
    this.publish();
    return false;
  }

  private compute(): Snapshot {
    const cur = this.current;
    if (!cur) return NO_DOC;
    const conflict = this.conflict;
    let saveState: SaveState;
    if (conflict) saveState = "conflict";
    else if (this.failed) saveState = "failed";
    else if (this.inFlight && this.showSaving) saveState = "saving";
    else if (this.dirty()) saveState = "edited";
    else saveState = "saved";
    return {
      id: cur.id,
      saveState,
      words: countWords(this.view?.state ?? cur.entry.state),
      error: coreErrorOf(this.error),
      conflict,
      missing: this.outside.missing,
      working: this.outside.working,
      outsideError: this.outside.error,
      failure: this.failure.view,
    };
  }

  private publish() {
    const next = this.compute();
    const prev = this.snap;
    if (
      prev.id === next.id &&
      prev.saveState === next.saveState &&
      prev.words === next.words &&
      prev.error === next.error &&
      prev.conflict === next.conflict &&
      prev.missing === next.missing &&
      prev.working === next.working &&
      prev.outsideError === next.outsideError &&
      prev.failure === next.failure
    )
      return;
    this.snap = next;
    for (const listener of this.listeners) listener();
  }
}
