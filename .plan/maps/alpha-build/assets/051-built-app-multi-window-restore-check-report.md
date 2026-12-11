# Decision report: 051 built-app multi-window restore check

Work: new `apps/desktop/tests/smoke/restore2.spec.ts` (three checks). No other source file changed. Gates run: `bunx tsc --noEmit` and `bunx biome check tests/smoke` in `apps/desktop` pass. The smoke suite cannot run on this host, so the spec has never run. CI's Linux job is its first run.

## Decisions

1. **Can the driver follow a second window?** Options: assume no (ticket 041's note), or ask the driver at run time. Chose to ask at run time (implementer). This host has no `tauri-driver` or `WebKitWebDriver`, so it could not be tried here. The source says it should work: wry 0.58.2 builds every webview with `is_controlled_by_automation(web_context.allows_automation())` (`webkitgtk/mod.rs:413`) and the Tauri windows share one web context. Nothing proves the driver's `getWindowHandles` lists the window. The spec is the proof.
2. **What the spec does when the driver cannot follow.** Options: fail, or skip with a printed reason. Chose to skip (mocha pending) and print a `TWO-WINDOW PROBE:` line naming the reason (implementer). A failure would turn CI red over a driver limit and not an app bug. The skip never reports a check that did not happen as green: the report returns a ticket 030 row either way, and the CI log line says which case ran.
3. **How the second window opens.** Options: a second `project_open` from the window holding Project A, or the Open dialog. Chose `project_open` from the page (implementer), the way `openProjectByPath` already does. Called from a window that holds a Project, the shell builds `project-N` and answers `openedInNewWindow`, which the spec asserts.
4. **How the windows are told apart.** By title: every Project window's title is the Project name (`shell.rs:396`, `430`, `434`), and `support.ts:172` and `restore.spec.ts:85` already wait on it (green on CI). The spec switches to each handle and reads the title, polling until both show.
5. **Per-window values.** The two Projects hold the same 10k-word text, so a cursor or scroll that leaks from one window into the other would look right if the numbers matched. They differ on purpose: 3 against 5 page-downs, +300 against +900 px of scroll, 900 wide against 1000. The spec asserts the saved Document, cursor, scroll and width differ between the two entries.
6. **Relaunch.** `browser.reloadSession()` after the SIGTERM quit, with no edit to `state.json`: the quit keeps both Projects in the open list (asserted), so `Shell::launch` opens both windows itself. The old restore.spec rewrote the list to one Project. After the relaunch each window is checked on its own: Document selected, other Document not, scroll near the saved one (larger of 300 px or 25%, as restore.spec), width within 4 px. After a second quit the entries are compared: same Document, same cursor, scroll in range, window size equal.
7. **Linux only.** Skipped elsewhere: the quit uses SIGTERM and `/proc`, as restore.spec.
8. **No edit to restore.spec.ts or ticket 030.** The proven one-at-a-time spec stays as it is (it covers the case where the driver cannot follow). Ticket 030 was edited by tickets 042 and 049, so the row below goes to the master.

## Audit

Single mode with the Claude seat (haiku): Gemini weekly quota used up, Copilot credits 18.

- Round 1: DISAPPROVE, score 7. Blocking 1, window titles may not equal the Project name: rebutted with `shell.rs:396,430,434`, `support.ts:172` and `restore.spec.ts:85`. Minor 2, `deepEqual` on the window size after the quit while the early check allows 4 px: declined. `restore.spec.ts` does the same and ran green on CI, and the saved size is the logical size of the window, so drift would be a real restore bug. Minor 3, a skip looks green in CI: accepted as a limit, covered by the printed probe line and the checklist row.
- Round 2: APPROVE, score 8. Minor 3 stays.

## Surfaced

- Ticket 030 row (the master adds it): "With two Project windows open (File > Open Project from a Project window), give each its own Document, cursor, scroll and size, quit, and relaunch. Both windows come back, each with its own Document, cursor, scroll and size." Needed only if CI's run of `restore2.spec.ts` prints `TWO-WINDOW PROBE: the driver cannot follow the second Project window`. If it prints `the driver follows both windows` and passes, the row is not needed.
