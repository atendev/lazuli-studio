---
type: task
blocked_by: ["016", "017"]
assets: []
claimed_by: wfm-alpha-build-master-1796905455
claimed_at: 2026-12-10 14:09 UTC
---

## Question

Build restore on reopen: the open Document, cursor and scroll, Binder expansion, window size and Binder width.

## Decisions used

- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Restore on reopen.
- [Project format](../../alpha-planning/tickets/004-project-format.md): App state (`state.json`).
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): `restore_state_set` (debounced about every 2 s and on close; the Rust side saves window size).

## Tests

- UI test: changes to the open Document, cursor, scroll, expanded Folders and Binder width send one debounced `restore_state_set`, and one more on close.
- Reopen restores each; a restored Document that no longer exists falls back to the empty state; a cursor past the end of a changed file is clamped.
- Rust test: window size and position round-trip through `state.json`, and a position off every monitor is reset to a visible one.

## Done when

- [ ] Quitting and relaunching restores every open window as it was.
- [ ] **Done test:** in the built app, open two Projects, open a Document in each, scroll, resize, quit, relaunch, and both windows return to the same Documents, cursors and sizes.

## Handoff

Branch `t3/ui-restore-window-state`, SHA f7ec66e (pushed, no PR yet). Audit round: 0 (no council run yet). Tag `wfm-alpha-build-026-1796905455`.

**Done**
- Core: `WindowPosition` and `ProjectRestore.position`, `AppState::window_position_set`; two tests in `crates/lazuli-core/tests/app_state.rs`.
- Shell: pure `apps/desktop/src-tauri/src/window_geometry.rs` (`place`, `title_strip_visible`, 9 tests); `WindowHost::restore_position` (default no-op, `TauriHost` impl in `host.rs`); `Shell::window_moved` (ignores -32000,-32000); position saved with size on close and in `free_windows`; `WindowEvent::Moved` in `lib.rs`; shell test `window_position_is_saved_and_handed_to_the_host_on_reopen`. 78 desktop tests, clippy clean.
- UI: new `restoreState.ts` (`RestoreSaver` 2 s debounce, `ViewportTracker`, `useRestoreState`, answers `flush_request`: saves Document, writes whole state once, then `flush_done`). `editorController.ts` got an `extra` extension arg and `getView()`. `ProjectWindow.tsx` starts on the restored Document. `fakeBindings.ts` has `flushRequest` and `flushDone`. `Binder.test.tsx` width waits 4 s for the debounce. `restoreState.test.tsx`: 10 tests. Vitest (chromium) 32 pass, Playwright 16 pass, tsc and biome clean.

**Left, in order**
1. Run `bun run ci` with `LAZULI_BROWSER=chromium` plus `cargo nextest run --workspace`.
2. Council audit, `single-mode` (Claude seat only), against Tests and Done when. Fix to APPROVE, up to five rounds.
3. One bounded built-app attempt (about 25 calls) on an isolated KWin session, per `assets/014-ipc-document-and-events-report.md`. If the app cannot be driven, narrow the Done test to Rust, Vitest and Playwright proof and surface a task blocked by ticket 028. Note: on Wayland, window position cannot be read or set, so only size is checked there.
4. Write `assets/026-ui-restore-state-report.md` (no unslop), commit.
5. Open PR against `wayfinder/alpha-build-master`, `link_pull_requests`.
6. Run the Timing close, write `## Answer` (delete this Handoff), commit, push, return DONE with the Decisions line.

**Decisions to record**: the UI had no `flush_request` handler at all, so this ticket adds it (surface: closing a window needed it). Position is physical pixels, size logical. A brief flash at the default position before the move is accepted. Surface a task if Wayland needs position handling.

**Read first**: `restoreState.ts`, `ProjectWindow.tsx`, `window_geometry.rs`, `shell.rs` (`window_moved`, `save_geometry`).
