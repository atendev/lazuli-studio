# Ticket 032: open failed message for a second launch

Audit: single-mode council, Claude seat only (the Gemini and GPT seats are out of quota). Round 1, APPROVE, score 8, one minor problem declined.

## Decisions

1. **Reuse the design from ticket 015.** Question: does the message need a new screen? Options: reuse the Open failed dialog; design a second-launch variant. Choice: reuse. `OpenFailedDialog` already shows the path and a reason for `NotAProject`, `Damaged` and `FormatTooNew`, and the rows in `docs/needed-screens.md` are marked done. Made by: main thread. No new visual, so no question to the user.
2. **The start window already read `launch_report`; the gap was the second launch itself.** Finding: `Shell::second_launch` stored a failed path in `failures` but never told a start window that was already loaded, so the message would never show. Options: emit `open-failed` to the start window; make the UI poll; add a nudge event. Choice: emit the existing `OpenFailed` event to window `main` and focus it, without storing the failure (so a reload does not show it a second time). Made by: main thread. Audit verdict: approved.
3. **No start window open.** Question: where does the message show when only Project windows are open? Options: show it in a Project window; create a start window. Choice: store the failure and create a start window, which reads `launch_report` on load. Project windows have no Open failed dialog, and the start window is the one place that owns it. Made by: main thread.
4. **StrictMode drained the report.** Finding: React StrictMode runs the load effect twice. The first call drained `launch_report` and the `live` guard then threw the result away. Choice: apply the failures before the `live` check. Production builds are unaffected but dev and tests were. Made by: implementer, found by the Playwright flow failing.
5. **Mock drain.** Question: how does a static Playwright mock model a list that is emptied on read? Choice: a `{ __drain, __empty }` answer remembered in `sessionStorage`, which survives a reload. Made by: implementer.
6. **Tests.** Rust: two shell tests (event goes to `main` once and the report stays empty; a start window is created when none is open). Vitest: path shown, and a StrictMode drain regression. Playwright: the Done test, shows once and not after a reload. Ticket 028's suite can reuse the flow.

## Declined minor problem

- A failure emitted to a start window that is still loading, before its listener is registered, is lost. Declined: the window is created at launch and the listener registers right after load, so the window is tiny and only a second launch inside it matters. Storing as well as emitting would show the message twice.

## Skipped gates

- Council seats for Gemini and GPT (no quota). Jev audit (parent ran it). CI runs (master runs them on the merged batch).
