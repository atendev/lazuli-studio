---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796993785
claimed_at: 2026-12-11T12:58:00Z
---

## Question

Check two things in the built app: the 10k-word live preview chapter (open under 100 ms of render work, scrolling without dropped frames on the software renderer), and restore on reopen (two Projects, a Document in each, scroll, resize, quit, relaunch, same Documents, cursors and sizes).

## Decisions used

- [UI live preview marks](./018-ui-live-preview-marks.md): the built-app Done test was narrowed to Vitest browser proof (about 70 ms open on Chromium, CI bounds 500 ms and 100 ms per scroll step).
- [UI restore state](./026-ui-restore-state.md): narrowed to Rust, Vitest and Playwright proof plus a seeded relaunch that restored window size and Binder width on an isolated KWin.

## Tests

- The tauri-driver smoke suite (ticket 028) runs both checks on the built app. The restore check needs ticket 040 fixed first.

## Done when

- [ ] The smoke suite or the release checklist (ticket 030) covers both checks above.

## Notes

Surfaced by tickets 018 and 026. Fold into ticket 028's smoke suite or ticket 030's manual checklist, like tickets 036 to 038.
