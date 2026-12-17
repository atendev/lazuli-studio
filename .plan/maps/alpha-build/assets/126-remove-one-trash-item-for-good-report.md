# 126 decision report

Council: single-mode (Claude seat only, haiku). Gemini and GPT seats out of quota. Round 1: APPROVE, 8/10, no blocking problems.

## Decisions
1. **Core command.** `Project::trash_remove(id, trasher)` for one top-level Trash node; live, nested and unknown ids give NotFound. Chosen by main thread. Options: new function with the per-node code copied, or extract it from `trash_empty`. Extracted `discard_trashed`, shared by both, so Empty Trash behaviour is unchanged (its tests still pass).
2. **"Journaled like Empty Trash".** Empty Trash has no journal; it moves files to the system trash, prunes the tree and index, writes `binder.json`, and keeps the tree pruned if that write fails. `trash_remove` does the same. A system-trash move cannot be undone, so a rename-style journal would not help.
3. **Names.** Core `trash_remove`, CLI `lazuli remove <project> <item>` (hidden `--trash-dir`), IPC `trash_remove`. Main thread.
4. **Scope table.** Added no menu item and no context-menu entry; only the Delete key row changed in `docs/v010-scope.md`. Core architecture command table updated.
5. **UI.** Delete on a top-level Trash row opens a new dialog "Remove this item?" (names the Item and the Project, focus on Cancel, button "Move to system trash"), same shape as the Empty Trash dialog. Delete on a row inside a trashed Folder does nothing, like Backspace. Wording was chosen in auto mode, not user-reviewed. No new visual design, so no light/dark screen check was run.
6. **Tests.** Core (4), CLI (1), shell (1), Vitest (3 Binder, 1 dialogOverflow failure case), Playwright e2e (1, not run here).

## Declined minor problems (all from the one seat)
- No test for a `binder.json` write failure after remove: same code path and behaviour as the existing Empty Trash write-failure rule.
- `REMOVE_FAILED` label in Binder only fires if opening the dialog fails: mirrors the `emptyTrash` pattern; the real failure label is tested in dialogOverflow.
- Cancel while the move is under way closes the dialog but the move continues: low impact, same as Empty Trash.
- Index written after binder write, so a binder write failure leaves ids in `index.json` until the next write: documented and matches Empty Trash.

## Gates (local; GitHub CI skipped by instruction)
cargo fmt, clippy -D warnings, cargo test --workspace, bun test scripts, contrast, tsc, biome ci, vitest on Chromium (782 pass). WebKit, Playwright and the smoke suite were not run on this host. The built app was not launched.
