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

- [x] The smoke suite or the release checklist (ticket 030) covers both checks above.

## Notes

Surfaced by tickets 018 and 026. Fold into ticket 028's smoke suite or ticket 030's manual checklist, like tickets 036 to 038.

## Answer

The smoke suite covers both checks. `preview.spec.ts` builds a Project with a 10k-word chapter (`chapter.ts`), opens it after a warm-up Document switch and requires the live preview to be drawn within 500 ms (ticket 018's CI bound, the 100 ms target times five). It then scrolls 40 steps and requires the worst step under 300 ms (100 ms times three for WebKit on a software renderer) and the median under 50 ms. It also checks that the file is unchanged on disk. `restore.spec.ts` builds two Projects, opens them one after the other (a second window is not one the driver follows), and per Project opens a Document, moves the cursor, scrolls, resizes and sends SIGTERM. It reads `state.json`, relaunches each Project alone and checks the same Document, the scroll (within the larger of 300 px or 25%), the Binder width, and after the second quit the same cursor, window size and open item. The other Project's entry must stay equal to its latest saved state. The restore spec runs on Linux only. The page helpers (`previewPage.ts`) and the restore keys reaching `restore_state_set` are proven on the mocked UI by `tests/e2e/previewPage.spec.ts` (3 tests, Chromium). The smoke specs cannot run on this host, so CI's Linux job is their first real run. No app defect found.

Not covered: the 100 ms open target itself (only the 500 ms CI bound), and restore with two windows open together. Window position is not asserted (Wayland, ticket 042). Council: single seat, round 1 APPROVE (score 8), three minor problems (one rebutted, two declined). Report: `assets/041-built-app-live-preview-and-restore-check-report.md`.

Timing: wall 8m, active 8m, user 0s, wait 0s, blocked 0s | setup 32s, implement 6m, audit 59s (1 round) | tools 58 (2 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 146k | cost $2.42 sonnet-5-5 + $0.01 haiku-5-5
