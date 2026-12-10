# 014 IPC document and events: decision report

Branch `t3/ipc-document-and-events-4` (continues `-2` at `8b49723`, which continues `t3/ipc-document-and-events` at `7681334`). Audit: council single-mode, Claude seat only, because the Gemini and GPT seats were out of quota. Rounds 1 and 2 DISAPPROVE (6 and 6), round 3 APPROVE (8). Work was split over three threads; this report covers the decisions the last thread could see, from the ticket's handoff and its own work.

## What is built

- All Document commands from the architecture table except `attachment_add` (out of v0.1.0), with `document_save` results passed through unchanged.
- A watcher per window, started in `open_project`, reporting `document_changed` and `document_missing` to that window. Window focus calls `WatchHandle::recheck` for the open Document.
- A flush board: `flush_request` goes to the window, `flush_done(token, ok)` answers it. `ok: false` stops the close. No answer in 10 s sends `flush_timed_out` so the Save failed path starts instead of the close hanging.
- `close_requested` (window close button and Close Window) and `quit` both flush first.
- `quit` now frees every window's Project (joining its watcher) on the quitting thread before `host.exit()`.
- A debug-only launch hook (`LAZULI_OPEN_DOC`, `LAZULI_SAVE_DOC`, compiled out of release builds).

## Decisions

| # | Question | Options | Choice | Made by | Verdict |
|---|---|---|---|---|---|
| 1 | Does `project_close` flush? | Flush inside it, or leave it as the UI's forced close | Leave it. It is the forced close the architecture table (line 72) names, used after the UI has flushed or the writer chose Close anyway. The close button, Close Window and Quit all flush (`lib.rs` CloseRequested to `close_requested`; `quit`). The table note was added to `docs/core-architecture.md`. | Main thread, on the master's instruction | Rebutted. Round 3 listed it as minor and accepted it. |
| 2 | Where does `window_closed` run when a window is destroyed? | On the event loop, or on a spawned thread | Spawned thread. The watcher join can wait up to 30 s on a shared index write, which must not block the event loop. `project_close` stays synchronous because a re-open of the same Project needs the old one freed first. | Implementer (round 1 finding) | Fixed |
| 3 | The detached thread has no join, so quit might exit with the watcher still running | Join pending drops before exit, or prove the watcher is freed | `quit` drains the window map and drops each entry before `host.exit()` (`free_windows`). Test `quit_frees_every_project_before_the_app_exits` checks the window's Project is already gone when `exit()` is called. | Master picked "join or test"; implementer did the join and the test | Fixed |
| 4 | How to prove the Done test on the built app | Debug env hook on an isolated KWin, or narrow the Done test to the Rust integration test | Debug hook, one bounded attempt. It worked. | Master, then implementer | Done, evidence below |
| 5 | SIGTERM and OS exit do not flush | Add a signal handler now, or accept for v0.1.0 | Accept, surface a follow-up task blocked by 014. | Master | Accepted |
| 6 | Flush token type | Narrow `u32`, or keep `u64` | Keep. A counter would need four billion flushes to wrap. | Implementer | Declined (round 2) |
| 7 | `recheck` is called under the `inner` lock | Move out of the lock, or keep | Keep. It is a non-blocking channel send. | Implementer | Rebutted (round 2) |

## Built-app Done test

The debug build ran on an isolated KWin (`dbus-run-session kwin_wayland --virtual --socket wl-agent`, its own XDG dirs, `timeout`-wrapped). The hook opened the Document and saved it once; a script then wrote the file from outside. With `LAZULI_LOG_EVENTS=1` the app logged exactly one `document_changed` for the Document and none for its own save (the save returned `Saved`). Log: `.plan/maps/alpha-build/assets/014-built-app-run.log`. `pgrep -a kwin` afterwards showed only the user's own compositor.

Limit, stated plainly: the hook calls `shell.document_open` and `shell.document_save`, the same functions the commands call. It does not go through the webview IPC layer, because no UI calls `document_open` yet and there is no tauri-driver. The IPC path stays covered by the command wiring and, for end to end, by ticket 028.

## Audit

- Round 1 and 2 (Claude seat): DISAPPROVE 6 and 6. Blocking: no built-app proof of the Done test; `project_close` has no flush. Minor: detached thread not joined.
- Round 3 (Claude seat, sonnet): APPROVE 8, no blocking problems.
- Minor problems declined: 2.
  1. The built-app log comes from the debug hook, not the IPC layer. Declined: it exercises the watcher and the own-save suppression, which is what the Done test checks.
  2. `project_close` does not flush (see decision 1). Declined: documented design, every user-initiated path flushes.
- The Gemini and GPT seats were skipped for quota. There was no cross-check from a second provider.

## Gates

`cargo fmt --check`, `cargo clippy --workspace --all-targets -- -D warnings` and `cargo nextest run --workspace` (371 tests) all pass locally. `bindings.ts` regeneration leaves no diff. CI was not run on this branch; the master runs it on the merged batch. Windows and macOS CI could not be run locally.

## Surfaced

- Follow-up: SIGTERM and OS-exit do not flush; blocked by 014.
