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
