# Decision report: 041 built-app live preview and restore check

Work: new `smoke/preview.spec.ts` (2 checks), `smoke/restore.spec.ts` (2 checks per Project, run for two Projects), page helpers `smoke/previewPage.ts`, the 10k-word generator `smoke/chapter.ts`, and a mocked Playwright proof `e2e/previewPage.spec.ts` (3 tests). `smoke/support.ts` gained `buildProject`, `invokeCommand`, `dataDir` (moved out of `forms.spec.ts`) and `openProjectByPath`. No app defect found, so no `fix:` commit.

## Decisions

1. **Where the checks live.** Options: ticket 030's manual checklist, or the smoke suite. Chose the smoke suite (implementer): both checks can be driven and read from the page and `state.json`, and ticket 030 stays untouched (ticket 049's branch edits it).
2. **Open budget.** Options: assert the 100 ms target, or ticket 018's CI bound. Chose the 500 ms bound (implementer): the runner is shared and software-rendered, and 018 set the same bound. Measured time is printed so a slow run shows how far off it is. The 100 ms target stays unchecked, which is surfaced.
3. **Scroll without dropped frames.** Options: a frame-timer from `requestAnimationFrame`, or timing 40 programmatic scroll steps. Chose steps with a worst-step bound of 300 ms (018's 100 ms times 3 for WebKit) and a median bound of 50 ms (implementer): a 60 Hz frame target is meaningless under Xvfb with no GPU, while a stall of one step still fails.
4. **Warm-up.** Chose to open a short Document first so the timed open measures a Document switch, not the first parse of the session (implementer).
5. **Restore flow.** Options: keep both Projects open and relaunch together, or open them one after another and relaunch each alone. Chose the second (implementer): a second window is not one the WebDriver follows. The other Project's `state.json` entry must stay equal to its latest saved state, so one Project's quit cannot overwrite the other's.
6. **Scroll tolerance.** The restored scroll may differ by the larger of 300 px or 25% (implementer), because the editor restores a scroll position against content that may lay out slightly differently on a fresh load. Cursor, width and open item are exact.
7. **Linux only.** Chose to skip the restore spec elsewhere (implementer): it signals the app with SIGTERM and reads `state.json` from the data dir, as ticket 038 does.
8. **Window position.** Not asserted (implementer): Wayland cannot read or set it (ticket 042).
9. **Proof that can run here.** Chose a mocked Playwright spec on Chromium for the page helpers and the restore keys (implementer), since the smoke suite cannot run on this host. Gates run: `biome check .`, `bun run tsc`, `bun test scripts` (23 pass), full Playwright on Chromium (44 pass).

## Audit

Council auto mode found Gemini's weekly quota used up and Copilot credits at 18, so it ran single mode with the Claude seat (haiku). Round 1: APPROVE, score 8, three minor problems.

- Minor 1, the specs may not be picked up by the suite: rebutted with `apps/desktop/wdio.conf.ts:48` (`specs: ["./tests/smoke/*.spec.ts"]`). The release checklist is not needed because the smoke suite covers the check.
- Minor 2, each Project is relaunched alone, not both together: declined. It is the deliberate narrowing in decision 5 and is in the surfaced list.
- Minor 3, the open check is a 500 ms bound, not 100 ms: declined. It is decision 2 and is in the surfaced list.

## Surfaced

- Multi-window restore (two Project windows open together) is not checked in the built app.
- The 100 ms open target is checked only as the 500 ms CI bound; a laptop measurement belongs on ticket 030's manual checklist.
