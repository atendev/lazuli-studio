---
type: task
blocked_by: ["017", "014", "034"]
assets: []
claimed_by: wfm-alpha-build-master-1796914844
claimed_at: 2026-12-10T15:01:10Z
---

## Question

Build the UI side of outside changes: silent reloads, merged results, the File changed outside Lazuli dialog and the missing-Document state.

## Decisions used

- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Outside changes (An outside edit to the open Document, The open Document moved, renamed or deleted), What a save does (applying Merged), Who holds the text (reloads out of history, cursor mapped).
- [Obsidian behaviour check](../../alpha-planning/tickets/011-obsidian-behaviour-check.md): external writes show live; an external frontmatter change survived a later Obsidian edit.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- File changed outside Lazuli

The missing-Document empty state with its Recreate file action is part of the Editor empty states row that ticket 017 designs (017 includes that state in its design). This ticket builds it.

## Tests

- Vitest browser: a clean editor reloads on `document_changed` as one change from the common prefix and suffix, out of undo history, with the cursor mapped, and the reload waits while an IME composition or a mouse drag is active.
- A dirty editor saves at once; a `Merged` result is applied only when the editor is unchanged since the save was sent, otherwise the UI saves again against the new base.
- `Conflict` opens the dialog once with Keep mine and Use the outside version, pauses auto-save, updates its outside side in place when the file changes again, never stacks, and shows the `Changed outside Lazuli` save state. Both choices call `document_resolve` with the last shown disk hash, and a `Conflict` answer updates the dialog.
- `document_missing` shows the empty state with Recreate file; a dirty editor first sends `snapshot_write(id, text, Deleted)`; Recreate calls `document_recreate`.
- Playwright (mocked IPC): the full conflict path for each choice.

## Done when

- [ ] The dialog, the missing-Document state and the reload behaviour are built from the approved designs.
- [ ] **Done test:** in the built app with a real Project, editing the open Document in another editor reloads silently; an overlapping edit shows the dialog; each choice leaves the chosen text on disk and a snapshot of the other in `.lazuli/snapshots/`.

## Handoff

Branch `t3/ui-outside-changes`, council rounds used: 0, no code written yet. The user approved dialog layout A and the `docs/needed-screens.md` row is `done`.

Read first: `.plan/maps/alpha-build/assets/023-design-notes.md` (full design, edit list, tests) and `apps/desktop/src/editorController.ts`.

Left, in order:
1. `outsideChange.ts` (`OutsideChange`, `rebaseMerged`, `busyTracker`) with its Vitest tests.
2. Small edits to `editorController.ts`, `Modal.tsx`, `fakeBindings.ts`, `styles.css`; new `OutsideChangeDialog.tsx`; small edits to `ProjectWindow.tsx`.
3. Playwright `outside.spec.ts`, then `LAZULI_BROWSER=chromium bun run ci`.
4. One bounded built-app attempt on an isolated KWin session (never kill a parent PID, never `pkill kwin`), else narrow the Done test and surface a task blocked by ticket 028.
5. Council audit (single-mode), decision report `assets/023-ui-outside-changes-report.md`, PR to `wayfinder/alpha-build-master`, `## Answer`, Timing close.

Slices that could become their own ticket: (a) the missing-Document state with Recreate file, (b) the conflict dialog and `resolve`, (c) the clean-reload and Merged-rebase behaviour. Order (c), (b), (a) is the natural build order.

Open audit problems: none yet.
