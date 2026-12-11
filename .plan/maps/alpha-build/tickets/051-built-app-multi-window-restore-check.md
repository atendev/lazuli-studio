---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1796993785
claimed_at: 2026-12-11T13:33:00Z
---

## Question

Check restore on reopen in the built app with two Project windows open together: each window comes back with its own Document, cursor, scroll and size. Ticket 041's spec relaunches the Projects one after the other, because the WebDriver session does not follow a second window.

## Decisions used

- [Built-app live preview and restore check](./041-built-app-live-preview-and-restore-check.md): restore is proven one Project at a time.

## Tests

- A smoke spec that opens two Project windows (or a release checklist row if the driver cannot follow a second window), quits, relaunches and checks both.

## Done when

- [ ] The smoke suite or the release checklist (ticket 030) covers the two-window restore.

## Notes

Surfaced by ticket 041. Needs a way to switch the driver between windows; if there is none, fold it into ticket 030's manual rows.

## Answer

`restore2.spec.ts` in the smoke suite opens two Project windows together and asks the driver for both: `getWindowHandles`, then `switchToWindow` to each, matched by window title (the Project name). It gives each window its own Document, cursor, scroll and size, quits with SIGTERM, relaunches (the open list holds both, so both windows reopen), and checks each window and the saved entries. It has never run, because this host has no `tauri-driver` or `WebKitWebDriver`. wry builds every webview as automation-controlled, so the driver should list the second window, but only CI's Linux run shows it.

If the driver cannot list or switch to the second window, the spec skips and prints `TWO-WINDOW PROBE: ...` with the reason, and the two-window restore becomes a row in ticket 030's checklist (text in the decision report). `restore.spec.ts` stays as the one-at-a-time proof. Excluded: editing `restore.spec.ts`, faking a second window through the first window's page, and editing ticket 030 from this branch.

Decision report: [051 report](../assets/051-built-app-multi-window-restore-check-report.md).

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | setup 1m, audit 1m (2 rounds) | tools 24 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 118k | cost $1.01 sonnet-5-5 + $0.01 haiku-5-5
