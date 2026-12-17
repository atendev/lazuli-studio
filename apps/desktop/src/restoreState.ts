import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { useCallback, useEffect, useRef, useState } from "react";
import { findNode, kindOf } from "./binderModel";
import { type BinderDto, commands, type ProjectRestoreDto } from "./bindings";
import type { EditorController } from "./editorController";

/** How long a change waits for more changes before `restore_state_set` is sent. */
export const RESTORE_DELAY_MS = 2000;

type Patch = Parameters<typeof commands.restoreStateSet>[0];

/** A cursor kept inside the text, in UTF-16 code units. */
export function clampCursor(cursor: number | null | undefined, length: number): number {
  return Math.min(Math.max(0, Math.floor(cursor ?? 0)), length);
}

/** The Document to reopen: the saved one, if it is still a Document in the tree. */
export function restoredDocument(
  restore: ProjectRestoreDto | null | undefined,
  tree: BinderDto,
): string | null {
  const id = restore?.openItem;
  if (!id) return null;
  const node = findNode(tree, id);
  return node && kindOf(node) === "document" ? id : null;
}

/** Merges changes and sends them once they stop coming. `flush` sends what waits, at once. */
export class RestoreSaver {
  private pending: Patch = {};
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly send: (patch: Patch) => Promise<unknown>,
    private readonly delay = RESTORE_DELAY_MS,
  ) {}

  patch(change: Patch) {
    this.pending = { ...this.pending, ...change };
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.delay);
  }

  /** Sends `base` over the waiting changes, so a close writes the whole state as it is now, not as it was queued. */
  async flush(base: Patch = {}) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const patch = { ...this.pending, ...base };
    this.pending = {};
    if (Object.keys(patch).length === 0) return;
    await this.send(patch).catch(() => {});
  }

  dispose() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}

/** Follows the open Document's cursor and scroll in the editor's one view. */
export class ViewportTracker {
  cursor = 0;
  scroll = 0;
  onChange: (() => void) | null = null;

  readonly extension: Extension = [
    EditorView.updateListener.of((update) => {
      if (update.selectionSet || update.docChanged) this.changed(update.view);
    }),
    EditorView.domEventHandlers({
      scroll: (_event, view) => {
        this.changed(view);
      },
    }),
  ];

  private changed(view: EditorView) {
    this.sample(view);
    this.onChange?.();
  }

  sample(view: EditorView) {
    this.cursor = view.state.selection.main.head;
    this.scroll = view.scrollDOM.scrollTop;
  }

  /** Puts the cursor and scroll back. The cursor is clamped to the text as it is now. */
  apply(view: EditorView, cursor: number | null | undefined, scroll: number | null | undefined) {
    const anchor = clampCursor(cursor, view.state.doc.length);
    view.dispatch({ selection: { anchor } });
    const top = Math.max(0, scroll ?? 0);
    requestAnimationFrame(() => {
      view.scrollDOM.scrollTop = top;
      this.sample(view);
    });
  }
}

type Inputs = {
  controller: EditorController;
  tracker: ViewportTracker;
  restore: ProjectRestoreDto | null | undefined;
  /** The Document the editor shows, or null. */
  openDocId: string | null;
  expanded: ReadonlySet<string>;
  binderWidth: number;
};

/**
 * Saves what the window needs to come back as it was (the open Document, cursor, scroll, expanded
 * Folders and Binder width), restores the cursor and scroll after the first show, and writes the
 * whole state at once for a close.
 */
export function useRestoreState(inputs: Inputs) {
  const { controller, tracker, restore, openDocId } = inputs;
  const [saver] = useState(() => new RestoreSaver((patch) => commands.restoreStateSet(patch)));
  const first = useRef<{ id: string } | null>(restore?.openItem ? { id: restore.openItem } : null);
  const latest = useRef(inputs);
  latest.current = inputs;

  useEffect(() => {
    tracker.onChange = () => {
      if (latest.current.openDocId) saver.patch({ cursor: tracker.cursor, scroll: tracker.scroll });
    };
    return () => {
      tracker.onChange = null;
      saver.dispose();
    };
  }, [tracker, saver]);

  const initial = useRef(true);
  useEffect(() => {
    const firstRun = initial.current;
    initial.current = false;
    if (openDocId === null && !(firstRun && restore?.openItem == null)) {
      saver.patch({ openItem: null });
    }
  }, [openDocId, restore, saver]);

  /** Call once `controller.show(id)` worked. */
  const afterShow = useCallback(
    (id: string) => {
      const view = controller.getView();
      if (!view) return;
      if (first.current?.id === id) {
        tracker.apply(view, restore?.cursor, restore?.scroll);
      }
      first.current = null;
      tracker.sample(view);
      saver.patch({ openItem: id, cursor: tracker.cursor, scroll: tracker.scroll });
    },
    [controller, tracker, saver, restore],
  );

  /** Call when `controller.show(id)` failed. True means the failure was a restored Document that is gone. Clears the restore marker. */
  const takeFailedRestore = useCallback((id: string) => {
    const was = first.current?.id === id;
    first.current = null;
    return was;
  }, []);

  const saveState = useCallback((patch: Patch) => saver.patch(patch), [saver]);

  /** Sends the whole state as it is now, ahead of anything queued. */
  const writeState = useCallback(async () => {
    const now = latest.current;
    const view = controller.getView();
    if (view && now.openDocId) tracker.sample(view);
    await saver.flush({
      openItem: now.openDocId,
      ...(now.openDocId ? { cursor: tracker.cursor, scroll: tracker.scroll } : {}),
      expanded: [...now.expanded],
      binderWidth: now.binderWidth,
    });
  }, [controller, tracker, saver]);

  return { afterShow, takeFailedRestore, saveState, writeState };
}
