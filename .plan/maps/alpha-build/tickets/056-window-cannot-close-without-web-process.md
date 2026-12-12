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

- [x] Closing the terminal that runs Lazuli saves and exits.
- [x] **Done test:** with the web process killed, the window can still be closed.

## Answer

Keep the window and let it close. It is not closed or reloaded automatically, because a window that vanishes on a crash explains less than one left on screen. Fixed in `4bea24b`.

- **Terminal close:** SIGHUP is blocked before the webview's processes start, which they inherit, and one thread waits for it with `sigwait`. The page stays alive long enough to save, then the app quits.
- **Dead web process:** WebKitGTK's `web-process-terminated` calls `Shell::page_lost`, so closes and quits stop waiting for that window. A new page load clears the mark, so a reloaded window has to flush again. Text the dead page had not saved is lost.

**Checked.** On a virtual display, with the web process killed, the old build stayed running and the new one quit. The user checked the AppImage on 2026-12-12: closing the terminal closed Lazuli with the new words saved, and after killing the web process the close button worked.

Not reproduced: the original hang. Hanging up a pseudo-terminal quit the old build too, so how a real terminal close left the window up is not known. Windows and macOS do not report a dead page to the shell yet.
