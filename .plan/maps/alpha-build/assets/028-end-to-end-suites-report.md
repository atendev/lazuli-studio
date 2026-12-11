# 028 End-to-end suites: decision report

Ticket 028. Branch `t3/end-to-end-suites-028`. Auto mode, child of wayfinder-master. Council: single mode, Claude seat (Gemini weekly quota used up, Copilot credits 18 at or below 20).

## Decisions

| # | Question | Options | Choice | By |
|---|---|---|---|---|
| 1 | Which flows need new mocked specs | Rewrite all in one file; add only the gaps | Existing specs already covered New project, binder add/rename/reorder/trash/put back, edit and save, find and replace, conflict, Save failed, focus mode, saved theme and zoom. `flows.spec.ts` adds Open project (picked, recent, already open), Empty Trash, switch Documents, and live theme and zoom from `prefs-changed`. | main thread |
| 2 | How to prove every flow has a spec | Trust the list in the ticket; a checked manifest | `tests/e2e/flows.json` maps each flow to a spec file and test title, and `scripts/e2e-flows.test.ts` (in the `bun test scripts` gate) fails on a missing flow or a title not found as a string literal | main thread |
| 3 | How the smoke suite starts a Project, since the folder picker is native | Drive the OS dialog; emit the event the picker's menu item sends; call `project_create` over IPC | Emit `new-project-requested` through `plugin:event|emit`, then use the real New project dialog and the real core | main thread |
| 4 | Where the smoke state lives | The real app data dir; a scratch dir | `wdio.conf.ts` makes a scratch folder, points `LAZULI_DATA_DIR` at it, wipes it before each session, and removes the folder only when it made it and all passes | main thread, council seat (round 1) |
| 5 | Entry point takes the app path | Env only; a script argument | `scripts/smoke.ts [path]` sets `LAZULI_APP`; `bun run ci` calls it under `xvfb-run`. Ticket 029 passes the installed binary or the AppImage. | main thread |
| 6 | The four disk checks | IPC-driven; UI-driven | UI-driven in one session on one Project: new Project folder and files; type in the editor and read the saved file; write the open Document from outside and wait for the editor; rename in the Binder and check the renamed file and the rewritten `[[link]]` in another Document | main thread |
| 7 | Run the smoke suite here | Install tools; leave to CI | Not run. This host has no `xvfb-run`, `WebKitWebDriver`, `tauri-driver` or runnable WebKit. The smoke selectors were checked on the mocked app with a Playwright probe, and CI is the real check. | main thread |

## Audit

Round 1: DISAPPROVE 6. Blocking: (1) the Empty Trash mock emptied Manuscript too, so the test passed for the wrong reason (fixed: the mock keeps the tree and empties only the Trash; the test asserts the Chapters stay); (2) the smoke suite and CI have not run (rebutted: the tools are missing on this host and the master runs CI on the merged batch). Minor, fixed: title check used a bare substring; wdio removed a caller-supplied directory.

Round 2: APPROVE 8. One minor problem declined: the title check also accepts a quoted title inside a comment or a prefix of a longer title. The check is a guard against forgetting a flow, and the specs themselves are the proof; a regex on `test(` would break titles that wrap lines or use template strings.

## Evidence

- `bun test scripts` 14 pass, `tsc` and Biome clean, `bun run test:e2e` 36 pass on Chromium (5 new). WebKit and the smoke suite unrun here.
