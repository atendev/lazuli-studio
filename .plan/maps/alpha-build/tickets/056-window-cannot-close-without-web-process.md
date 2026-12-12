---
type: task
blocked_by: []
assets: []
---

## Question

A Lazuli window whose web process has died can never be closed. Should the shell close it, reload it, or ask?

## What is known

- Seen by the user on 2026-12-12: the terminal running the AppImage was closed with the window still open. The window stayed and would not close. It had to be killed with SIGKILL; SIGTERM did nothing.
- The process was checked before it was killed: `lazuli-desktop` was alive with no WebKit child processes, and its terminal was deleted.
- From the code: `CloseRequested` calls `prevent_close` and waits for the page to answer `flush_request` (`FLUSH_TIMEOUT`, 10 s). With no page to answer, the close stops with `FlushTimedOut`, which is sent to the dead page. SIGTERM and SIGHUP run the same flush (`signals.rs`).
- Likely cause, not reproduced: the terminal's SIGHUP reaches the whole process group, so the web process dies before it can answer. A web process crash should leave the window in the same state.

## Done when

- [ ] Closing the terminal that runs Lazuli saves and exits.
- [ ] **Done test:** with the web process killed, the window can still be closed.
