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
