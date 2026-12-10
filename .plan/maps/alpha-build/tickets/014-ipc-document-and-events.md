---
type: task
blocked_by: ["012", "008", "009", "010"]
assets: []
claimed_by: wfm-alpha-build-master-1796896611
claimed_at: 2026-12-10T09:58:00Z
---

## Question

Wire the document commands, watcher events and the close and quit flush into the shell.

## Decisions used

- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Commands (Document group), Events (`document_changed`, `document_missing`, `flush_request`), Save failures, closing and quitting, Rename, move and trash with link rewrites (window side), `binder.json` changed from outside.
- [Tauri platform research](../../alpha-planning/tickets/006-tauri-platform-research.md): channels.

## Tests

- Rust integration tests: `document_save` results pass through unchanged; an outside edit made by a helper thread reaches a recording sink as one `document_changed`; a vanished file reaches it as `document_missing`.
- Close and quit: a test window stub answers `flush_done(token, ok)`; with `ok: false` the close is stopped; with no answer in 10 s the Save failed path starts instead of hanging.
- Window focus triggers the hash re-check of the open Document.
- `bindings.ts` regeneration check stays empty.

## Done when

- [ ] All document commands from the architecture table exist except `attachment_add`, which is out of v0.1.0.
- [ ] `flush_request` and `flush_done` run before every window close and before quit.
- [ ] **Done test:** with the built app on a virtual display and a test Project, a script edits a file from outside, and the shell logs one `document_changed` for the open Document and none for the app's own save.

From 010: wire `watch` and `Project::document_recheck` (through `WatchHandle::recheck`) into `open_project` and the window-focus command. `lazuli watch` already shows the event shapes.
