---
type: task
blocked_by: ["014"]
assets: []
claimed_by: wfm-alpha-build-master-1796905455
claimed_at: 2026-12-10 12:24 UTC
---

## Question

Flush open Documents when the app gets SIGTERM or an OS exit request, instead of exiting without a save.

## Decisions used

- [IPC for documents and events](./014-ipc-document-and-events.md): `flush_request` and `flush_done` run before every window close and before Quit. SIGTERM and OS exit requests were left without a flush for v0.1.0.

## Tests

- A test window stub answers `flush_done` after a simulated exit request, and the exit waits for it or for the 10 s timeout.

## Done when

- [x] An OS exit request (logout, shutdown) runs the same flush as Quit where the platform allows it.
- [x] **Done test:** the stub test above passes. SIGTERM behaviour is checked by hand on Linux.

## Notes

Surfaced by ticket 014. Not a v0.1.0 blocker: auto-save runs every few seconds, so the loss window is small.

## Answer

SIGTERM and SIGHUP (unix, `signal-hook`) and system exit requests (`RunEvent::ExitRequested` with no code, windows still open) now run the Quit flush through `Shell::exit_request`, then exit. A failed or timed-out flush leaves the app up with its Save failed dialog, and the next request retries. Windows relies on tao delivering the exit request; macOS and Linux have both routes.

Done test: the stub tests (`tests/document.rs`) pass, including a late `flush_done` answer, the 10 s timeout path, and a raised SIGTERM. The built debug app on an isolated KWin logged `flush_request` after SIGTERM (`assets/035-built-app-sigterm.log`); no UI answers `flush_done` yet, so the exit-after-answer half is Rust-test only.

Report: [assets/035-flush-on-sigterm-and-os-exit-report.md](../assets/035-flush-on-sigterm-and-os-exit-report.md)

Timing: wall 10m, active 10m, user 0s, wait 0s, blocked 0s | implement 8m, audit 39s (1 round) | tools 39 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 115k | cost $1.26 sonnet-5-5 + $0.01 haiku-5-5
