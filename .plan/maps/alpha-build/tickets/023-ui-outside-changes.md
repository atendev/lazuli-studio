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
