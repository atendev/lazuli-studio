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

- [x] All document commands from the architecture table exist except `attachment_add`, which is out of v0.1.0.
- [x] `flush_request` and `flush_done` run before every window close and before quit.
- [x] **Done test:** with the built app on a virtual display and a test Project, a script edits a file from outside, and the shell logs one `document_changed` for the open Document and none for the app's own save.

From 010: wire `watch` and `Project::document_recheck` (through `WatchHandle::recheck`) into `open_project` and the window-focus command. `lazuli watch` already shows the event shapes.

## Answer

The shell has every Document command except `attachment_add`, a per-window watcher that sends `document_changed` and `document_missing`, a focus re-check, and the `flush_request` / `flush_done` / `flush_timed_out` flow before every window close and before quit. Quit now frees every window's Project (joining its watcher) before the app exits. `project_close` stays the UI's forced close without a flush; every user-initiated close flushes. SIGTERM and OS exit do not flush (accepted for v0.1.0).

Done test: a debug-only launch hook (`LAZULI_OPEN_DOC`, `LAZULI_SAVE_DOC`) drove the built debug app on an isolated KWin session. An outside edit logged one `document_changed`, the app's own save logged none (`assets/014-built-app-run.log`). The hook calls the same shell functions the commands call, not the webview IPC path. Audit: council single-mode, Claude seat only, APPROVE 8 in round 3. Report: `assets/014-ipc-document-and-events-report.md`.

Surfaced: follow-up "Flush on SIGTERM and OS exit", blocked by 014.

Timing: wall 33m, active 32m, user 0s, wait 0s, blocked 0s | implement 19m, audit 11m (3 rounds), handoff 42s | tools 115 (10 subagent) | limits 0, compactions 0, handoffs 2 | ctx peak 154k | cost $4.29 sonnet-5-5 + $0.02 haiku-5-5
