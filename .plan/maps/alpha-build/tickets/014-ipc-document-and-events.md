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

## Handoff

Branch `t3/ipc-document-and-events`. Attempt 1 hit the 150k context limit before any audit. Audit round count so far: 0 (council not run yet; Claude seat only, single-mode, the Gemini and GPT seats are out of quota).

**Done (in the wip commit, local gates: clippy clean, 13 new tests + 43 desktop tests pass):**
- `dto.rs`: `OpenedDto`, `SaveOutcomeDto`, `ResolveChoiceDto`, `ResolveOutcomeDto`, `SnapshotReasonDto`.
- `shell.rs`: per-window `WatchHandle` started in `place_in_window` (events go through `WindowSink` to `Outbox`), rescue dir set to `<state_dir>/rescue`, `window_focused` calls `WatchHandle::recheck`, document methods, `FlushBoard` (token to answer channel), `close_requested`, `quit` (flushes every Project window, returns bool), `flush`, `flush_done`, `ShellEvent::FlushTimedOut`, builders `with_flush_timeout` and `with_watch_options`. ok:false stops the close silently; a 10 s timeout stops it and sends `flush_timed_out`.
- `commands.rs` and `lib.rs`: `document_open/save/resolve/recreate/close`, `snapshot_write`, `save_copy`, `flush_done`, new events registered, `CloseRequested` is intercepted (prevent_close, then `close_requested` on a thread). `project_close` stays a forced close (the UI calls it after Close anyway).
- `host.rs`: `DocumentChanged`, `DocumentMissing`, `FlushRequest`, `FlushTimedOut` Tauri events; `LAZULI_LOG_EVENTS=1` logs `lazuli-event ...` lines to stderr.
- Tests: new `apps/desktop/src-tauri/tests/document.rs`; `tests/shell.rs` and `tests/menu.rs` fakes now auto-answer `flush_request`.

**Left, in order:**
1. `docs/core-architecture.md`: add `flush_done` command, the `flush_timed_out` shell event, and a note that `project_close` does not flush.
2. Done test: built app on a virtual display (KWin per global rules) with `LAZULI_LOG_EVENTS=1`. No UI calls `document_open` yet, so check whether tauri-driver or WebDriver `execute` can invoke the commands. If not, state the gap: the Rust integration tests in `tests/document.rs` cover the same path with the real watcher.
3. Run `cargo fmt --check; cargo clippy --workspace --all-targets -- -D warnings; cargo nextest run --workspace --no-fail-fast`, plus `LAZULI_BROWSER=chromium bun run ci` if time allows (bindings check).
4. Council audit (single-mode Claude seat), up to five rounds, against the Done-when list.
5. Decision report to `.plan/maps/alpha-build/assets/014-ipc-document-and-events-report.md`, commit, push (no force), PR against `wayfinder/alpha-build-master`, link it. Then `## Answer` in this ticket (delete this Handoff section), run the Timing close, return DONE.

**Known risks to weigh in audit:** the watcher handle is dropped (joined) inside `window_closed`, which can run on the main thread from `WindowEvent::Destroyed`. SIGTERM and OS exit requests do not flush. No separate window-focus command was added; the native focus event drives the re-check.

**Read first:** `apps/desktop/src-tauri/src/shell.rs`, `tests/document.rs`.
