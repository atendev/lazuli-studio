---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T07:20:00Z
---

## Question

Check the outside-change handling in the built app with a real Project: editing the open Document in another editor reloads it silently, an overlapping edit shows the File changed outside Lazuli dialog, each choice leaves the chosen text on disk and a snapshot of the other in `.lazuli/snapshots/`, and deleting the open file shows the missing-Document state with Recreate file.

## Decisions used

- [UI outside changes](./023-ui-outside-changes.md): the built-app Done test was narrowed to Rust, Vitest and Playwright proof, because xdotool cannot drive the built app and the host has no tauri-driver.

## Tests

- The tauri-driver smoke suite (ticket 028) covers the outside edit, the overlapping edit with both choices, and delete then Recreate file.

## Done when

- [ ] The smoke suite or the release checklist (ticket 030) covers the checks above.

## Notes

Surfaced by ticket 023. Fold into ticket 028's smoke suite or ticket 030's manual checklist, like tickets 036 to 038.

## Answer

`apps/desktop/tests/smoke/outside.spec.ts` covers the checks in the built app, in one new file with no change to `support.ts`, `smoke.ts` or any other spec. It runs a silent reload of an outside edit, an overlapping edit with the File changed outside Lazuli dialog and both choices (Keep mine leaves my text on disk and the outside text in a snapshot; Use the outside version keeps the outside text and snapshots mine; each snapshot is found by Item id and carries the reason `outside-conflict`), and delete then Recreate file on the missing-Document pane. The overlap needs the outside write to land within the 1 s auto-save, which is the margin of one WebDriver round trip; the timeout message names that cause. The dirty-then-delete snapshot stays with the mocked Playwright test, because that order races the auto-save. Titles avoid doubled letters. The selectors and the in-page script were proved on the mocked UI in Chromium; CI's Linux job is the first real run. Excluded: the release checklist, since the spec covers every check.

Report: [043-built-app-outside-changes-check-report.md](../assets/043-built-app-outside-changes-check-report.md)

Timing: wall 43m, active 6m, user 37m, wait 0s, blocked 0s | implement 40m, audit 2m (4 rounds), fix 34s | tools 53 (10 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 140k | cost $1.79 sonnet-5-5 + $0.03 haiku-5-5
