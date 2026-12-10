# 023 design notes (written at handoff, nothing built yet)

User picked dialog layout A (words only, Keep mine primary and focused, Escape closes nothing). The `needed-screens.md` row is `done`.

## Core facts checked
- Core keeps ONE base (text and hash) per open Document. `document_save` Merged writes the merged text and moves the base to it. Saving the editor text again against the new base would overwrite the outside edits, so after a Merged the editor must be rebased, not just re-saved.
- `document_resolve` writes the loser snapshot (`outside-conflict`) itself, so the UI never calls `snapshot_write` for conflicts. `snapshot_write(id, text, "Deleted")` is only for a dirty editor on `document_missing`.
- `document_recreate(id)` returns `{text, hash}` of the core's base text.

## Design (new file `apps/desktop/src/outsideChange.ts`, class `OutsideChange`, host interface so controller edits stay small)
- State: `conflict {diskText, diskHash} | null`, `missing`, `outsideError`, a waiting reload `{text,hash}`.
- `changed(id,text,hash)`: ignore other ids and a hash equal to the editor's base hash; if missing, clear it (file came back); if a conflict is open, update its disk side in place; else store as waiting and run `settleWaiting`: if IME composing or a mouse drag is active do nothing (run again on `compositionend` or mouseup via `busyTracker`); clean editor means `applyDiskText` (one prefix/suffix change, `addToHistory:false`, cursor mapped); dirty editor means `saveNow()` at once.
- Merged result: track `sent` (a `ChangeSet` composed from every update since the save was sent). Rebase: `cs1 = ChangeSet.of(diffChange(sentText, merged))`, `mapped = cs1.map(sent)`, dispatch `mapped` on the current doc out of history, set base to merged text and hash, then the editor is dirty and schedules a save against the new base. With nothing typed this equals `applyDiskText`. Pure function `rebaseMerged` gets a unit test.
- Conflict outcome: `openConflict(diskText, diskHash)`; auto-save paused (`schedule` returns, `settle` throws "conflict" as today); status bar shows Changed outside Lazuli.
- `resolve(choice)`: `documentResolve(id, conflict.diskHash, editorText, choice)`. Resolved: clear conflict; UseDisk means `applyDiskText`; KeepMine means move base to `{text,hash}`, resume. Conflict answer: replace conflict in place. Missing: markMissing. Reject: set `outsideError`, keep the dialog.
- `markMissing()` (event, save Missing, resolve Missing): set flag, clear timers, publish, then if dirty `snapshotWrite(id, text, "Deleted")`. Saves and flush resolve quietly while missing (nothing to save). Pane shows a missing empty state (icon, name, text, Recreate file button, error line). `recreate()` calls `documentRecreate`, sets base, clears missing, resumes; a dirty editor keeps its text and saves it to the recreated file.
- `applyDiskText` must work with no mounted view (update the cached `EditorState`).

## Edits to existing files (keep small)
- `editorController.ts`: `DocumentApi` gets `resolve`, `recreate`, `snapshot`; `outside` instance; `conflict` becomes a getter over `outside.conflict` (remove `setConflict`); `schedule` and `settle` honour missing; `runSave` Merged, Conflict, Missing cases call the helper; `onDocChanged(changes)` composes `sent`; Snapshot gains `conflict`, `missing`, `outsideError`.
- `ProjectWindow.tsx`: pass the three api fns, render `<OutsideChangeLayer/>` (new file `OutsideChangeDialog.tsx`: dialog, `MissingDocument`, `useOutsideEvents` for `events.documentChanged` and `events.documentMissing`), `isEditing` false when missing.
- `Modal.tsx`: `[data-autofocus]` first in the focus selector so Keep mine gets focus.
- `fakeBindings.ts`: add `documentResolve`, `documentRecreate`, `snapshotWrite`, events `documentChanged`, `documentMissing`. `styles.css`: small block. Existing `editorController.test.tsx` line 266 tests Conflict state.

## Tests to write
Vitest (`outsideChange.test.tsx`): clean reload as one change, out of undo history, cursor mapped, deferred during composition and drag; dirty saves at once; Merged rebase (typed during save); Conflict dialog once, updates in place, both choices call resolve with last shown hash, Conflict answer updates; missing state with snapshot_write then Recreate. Playwright `tests/e2e/outside.spec.ts` (mocked IPC, `__lazuliEmit`): conflict path for each choice. Built-app check: one bounded KWin attempt (ticket 014 report), else narrow and surface a task blocked by ticket 028.
