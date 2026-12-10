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

Branch `t3/ipc-document-and-events-2` (second attempt; the first branch `t3/ipc-document-and-events` was at `7681334`). Audit rounds used: 2 (council single-mode, Claude seat only, Gemini and GPT are out of quota). Round 3 is next, up to round 5.

**Done (committed):** everything from attempt 1 (document commands, per-window watcher, flush board, `flush_done`, `flush_timed_out`, `close_requested`, `quit`), plus: `docs/core-architecture.md` has `flush_done`, `flush_timed_out` and the `project_close` note; `lib.rs` runs the `Destroyed` handler's `window_closed` on a spawned thread (the watcher join can wait up to 30 s on a shared index write; `project_close` stays synchronous because a re-open of the same Project needs the old one freed). Local gates are green: fmt, clippy `-D warnings`, 370 nextest tests. `.tools/bin/cargo-nextest` is copied in.

**Council round 1 and 2 (Claude seat, DISAPPROVE 6 both times):**
1. blocking, Done test: no built-app proof of the positive case (one `document_changed` for an open Document, none for the app's own save). A built-app launch on an isolated KWin stayed alive and logged nothing with no Document open. No UI calls `document_open` yet and there is no tauri-driver. I tried a page served on `localhost:1420` (the debug build's devUrl) that calls `document_open` and `document_save` through `window.__TAURI_INTERNALS__.invoke`. The webview loaded it once, but returned `undefined` and then stopped loading it on later runs. Scratch files are gone with the scratchpad.
2. blocking, `project_close` has no flush. Rebuttal: it is the UI's forced close needed by Close anyway (architecture line 72), and the close button, Close Window menu and Quit all flush. The seat wants this narrowed in writing or shown in the diff.
3. minor (round 2), detached `window_closed` thread has no join, so on quit the app may exit before the watcher is freed. Not tested.
Declined: u32 token narrowing (counter would need 4 billion flushes). Rebutted: `recheck` under the `inner` lock (non-blocking send). Accepted gap: SIGTERM and OS exit do not flush (surface as a follow-up ticket).

**Left, in order:**
1. Close problem 1. Best route: a debug-only (`cfg(debug_assertions)`) env hook such as `LAZULI_OPEN_DOCUMENT=<item path>` that makes the shell call `document_open` for the first window at launch, then run the built app on an isolated KWin (see global rules) with `LAZULI_LOG_EVENTS=1`, make an outside edit, and show exactly one `document_changed` line. For the own-save half, add a second debug env that saves once after open, or cite `tests/document.rs`. If a hook is unwanted, ask the master to move the Done test into ticket 028 and narrow the Done-when line in writing.
2. For problem 2, point at the exact code: `lib.rs` CloseRequested, `shell.rs` `Handler::CloseWindow`, `quit`, and the architecture table note.
3. For problem 3, add a test or make `quit` join pending watcher drops (for example keep the drop `JoinHandle`s in the shell and join them before `host.exit()`).
4. Re-run the gates, then audit round 3 (and onward to 5), write the report to `.plan/maps/alpha-build/assets/014-ipc-document-and-events-report.md`, push, open the PR against `wayfinder/alpha-build-master`, link it, add `## Answer`, delete this section, run the Timing close, and return DONE.

**Surface on DONE:** follow-up ticket for SIGTERM and OS-exit flush; built-app Done test in ticket 028 if the hook is not used.

**Read first:** `apps/desktop/src-tauri/src/shell.rs`, `lib.rs`, `tests/document.rs`.
