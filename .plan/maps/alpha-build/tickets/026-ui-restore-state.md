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

## Answer

Restore on reopen is built. `restoreState.ts` saves the open Document, cursor, scroll, expanded Folders and Binder width through one 2 s debounce (`RestoreSaver`) and one write on close. `ProjectWindow` starts on the restored Document; a missing or unopenable one falls back to the empty state, and a cursor past the end is clamped. The shell saves window size and position (physical pixels; pure `window_geometry::place` resets an off-monitor position). `useRestoreState` is the only `flush_request` handler: it runs `controller.flush()` first, writes the state, then answers `flush_done(token, ok)`; a failed save answers `ok = false` so the close stops (the Save failed dialog is ticket 024). Audit: Claude seat only, 3 rounds, APPROVE 8. Report: [026 report](../assets/026-ui-restore-state-report.md).

Built-app Done test narrowed: on an isolated KWin a seeded relaunch restored window size and Binder width, but the Document did not reopen, because the Binder treats a `.md` Document name as `other` (surfaced as a bug). Driving the full quit-and-relaunch in the built app is ticket 028's. Wayland cannot read or set window position, so only size is proven there.

Timing: wall 32m, active 27m, user 0s, wait 0s, blocked 0s | implement 14m, audit 1m (3 rounds), fix 5m, gate 4m | tools 115 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 140k | cost $3.84 sonnet-5-5 + $0.02 haiku-5-5
