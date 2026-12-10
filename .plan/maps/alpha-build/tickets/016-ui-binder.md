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

## Handoff

Branch `t3/ui-binder-016-finish2` (pushed, from `8438402`). No PR yet. Audit round 0 (no council run). Council: Claude seat only (single-mode), Gemini and GPT are out of quota. Screens approved by the user earlier (icons as drawn, "+" header menu, inline rename hint, Empty Trash wording C); do not ask again. Do not read the `*-screens-mock.html` files.

Done and pushed (tsc, Biome and `bun run test:browser` with `LAZULI_BROWSER=chromium` all pass, 71 tests):
- Rust: `trash_empty_ask` (shell.rs, commands.rs, lib.rs), a test in `tests/menu.rs`, `bindings.ts` regenerated.
- `Binder.tsx`, `binderModel.ts`, `Icons.tsx`, `ProjectWindow.tsx` (state, `binder_changed`, expanded and width restore, width drag and keys, `beforeBinderAction` and `onFailure` props), `App.tsx`, `styles.css`, `fakeBindings.ts`.
- Tests: `binderModel.test.ts`, `Binder.test.tsx`.
- Decisions to put in the report: a drop on the Trash trashes the Item with `item_trash` because the core refuses `item_move` into Trash; `item_move` gets the final index (a move down in one parent subtracts one); Enter on an invalid name keeps the field open; section rows carry `aria-label`; Escape closes menus; Biome a11y ignores on tree rows have reasons.

Left, in order:
1. Playwright e2e in `tests/e2e/binder.spec.ts`: add `emit` from `@tauri-apps/api/event` to `mock-entry.ts`, a stateful in-page mock (`mockIPC(cb, {shouldMockEvents:true})`, item_create/rename/move/trash/put_back, emit `binder-changed` with the whole tree). Cover add, rename, reorder, trash, put back, and a `binder_changed` that keeps the selection. Keep tests free of `mv`/`sed`/`cp`.
2. Built-app Done test: one bounded attempt (about 25 calls), per `assets/014-ipc-document-and-events-report.md`; otherwise narrow it and surface a task blocked by 028-end-to-end-suites.
3. Local gates: `cargo fmt --check; cargo clippy --workspace --all-targets -- -D warnings; cargo nextest run --workspace --no-fail-fast` (nextest is at `.tools/bin`), then `LAZULI_BROWSER=chromium bun run ci`. Check light and dark once (virtual display only).
4. Claude-seat council audit (up to five rounds), the report `assets/016-ui-binder-report.md` (no unslop), `wf-time.py close`, `## Answer` in this ticket (delete this Handoff section), push, PR against `wayfinder/alpha-build-master`, link it, return DONE.

Read first: this section, `ProjectWindow.tsx`, `tests/e2e/mock.ts`, `tests/e2e/app.spec.ts` lines 1 to 30.
