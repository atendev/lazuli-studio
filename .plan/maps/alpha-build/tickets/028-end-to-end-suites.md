---
type: task
blocked_by: ["013", "015", "016", "017", "022", "023", "024", "025", "026", "002", "032"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T05:36:00Z
---

## Question

Build the end-to-end suites: mocked Playwright flows for every v0.1.0 flow, and the tauri-driver smoke suite on the real app.

## Decisions used

- [Testing and release](../../alpha-planning/tickets/009-testing-and-release.md): End to end (the mocked IPC injection, the smoke suite checking disk results, the `CI=true` no-skip rule).

## Tests

- Mocked Playwright specs on WebKit, one per flow: New project, open, binder add, rename, reorder and trash, put back, Empty Trash, edit and save, switch Documents, find and replace, the conflict dialog, the Save failed dialog, focus mode, theme and zoom.
- tauri-driver + WebdriverIO smoke on the built app under xvfb, checking the disk: a new Project makes the expected folder, an edit saves, a rename renames the file and rewrites a link, and an outside edit reloads.
- The smoke suite runs the installed `.deb` and the AppImage in ticket 029, so its entry point takes the app path as an argument.

## Done when

- [ ] Every flow in the v0.1.0 scope has a mocked spec, and the smoke suite covers the four disk checks.
- [ ] **Done test:** `bun run ci` passes locally with Xvfb and WebKitWebDriver installed, and the same job is green on GitHub.

## Answer

Added `apps/desktop/tests/e2e/flows.spec.ts` (Open project, recent and already open, Empty Trash, switch Documents, live theme and zoom) beside the existing specs, and `flows.json` with `scripts/e2e-flows.test.ts` so a flow without a real test fails the scripts gate. The smoke suite (`tests/smoke/project.spec.ts`, helpers in `support.ts`) drives one real Project and checks the disk for the new Project folder, a saved edit, an outside edit reloading, and a rename that renames the file and rewrites a link. `scripts/smoke.ts [app path]` takes the app, and `bun run ci` runs it under `xvfb-run`. The folder picker is native, so the test sends the `new-project-requested` event and uses the real dialog. Mocked specs pass 36 on Chromium; the smoke suite and WebKit did not run here (no Xvfb, WebKitWebDriver or tauri-driver), so the first run is on CI. Report: `assets/028-end-to-end-suites-report.md`.

- Audit: Claude seat only, 2 rounds, APPROVE 8.

Timing: wall 5m, active 5m, user 0s, wait 0s, blocked 0s | implement 3m, audit 1m (2 rounds) | tools 45 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 152k | cost $1.76 sonnet-5-5 + $0.02 haiku-5-5
