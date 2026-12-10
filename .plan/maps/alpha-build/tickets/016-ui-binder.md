---
type: task
blocked_by: ["015", "009"]
assets: []
claimed_by: wfm-alpha-build-master-1796896611
claimed_at: 2026-12-10T10:50:00Z
---

## Question

Build the Binder: tree, icons, resize and hide, and every binder action with its dialogs.

## Decisions used

- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Binder.
- [Project format](../../alpha-planning/tickets/004-project-format.md): Items on disk, blocked names, Trash.
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Rename, move and trash (the UI saves the open Document first and the action is refused if that save fails), `binder_changed`. Ticket 009 supplies the link rewrites that `item_rename` and `item_move` run. There is no editor yet in this ticket, so the Binder calls a `beforeBinderAction()` hook that the shell provides (a no-op until ticket 017 registers the editor's flush); the refusal test lives in ticket 017.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- Binder item icons
- Binder actions
- Empty Trash confirmation

## Tests

- Vitest browser: the tree renders every item type with its icon; inline rename shows the hint for each blocked character and for a case-only clash; drag reorder emits `item_move(id, parent, index)` with the right index, also across Folders and into the Trash; the context menu shows the right entries per item.
- Binder width drag is clamped and reported for the restore state; Hide Binder and its shortcut toggle it.
- Rename and move through the mocked IPC call `beforeBinderAction()` first, and an action is cancelled when the hook rejects.
- Keyboard: arrows move, Enter renames, Delete moves to Trash; the tree is a labelled ARIA tree.
- Playwright (mocked IPC): add, rename, reorder, trash and put back a Document end to end; a `binder_changed` event replaces the whole tree without losing the selection.

## Done when

- [ ] The Binder shows the Manuscript, Research and Trash sections with icon and title rows only.
- [ ] New Document, New Folder, rename, drag reorder, context menu, move to Trash, put back and the Empty Trash confirmation wording are built from the approved designs; the wording replaces the placeholder string in the native confirmation from ticket 013.
- [ ] **Done test:** in the built app, a writer adds a Folder and two Documents, renames one, drags it into the Folder, trashes it, puts it back and empties the Trash, and the files on disk match what the Binder shows after each step.

From 013: the native Empty Trash confirmation uses placeholder wording. Replace it with the designed wording.
