# 024 ui-save-failures: decision report

Branch `t3/ui-save-failures-024` (continues `t3/ui-save-failures` at d484622). Auto mode, child of wayfinder-master. Audit: single-mode Claude seat (haiku), round 1, APPROVE 8. Gemini skipped (weekly quota used up), GPT skipped (Copilot credits 18 <= 20), per `get_usage`.

## Built

- `saveFailure.ts` (`SaveFailure`): dialog state per window. `failed()` opens the dialog once per failure streak; `succeeded()` re-arms it. `retry`, `saveCopy`, `closeAnyway`, `dismiss`, `closeStopped(timedOut)`.
- `SaveFailedDialog.tsx`: `SaveFailedLayer` (Retry focused, Save a copy…, Keep editing; Close anyway only when a close or quit was stopped) and `useFailureEvents` on `flush-timed-out`.
- `editorController.ts`: `failure` field, `Snapshot.failure`, third constructor argument `FailureApi`. `restoreState.ts`: a failed flush calls `failure.closeStopped(false)` before answering `flush_done(token, false)`.
- `native.chooseSavePath` and capability `dialog:allow-save`. CSS `.btn.danger`, `.btn.ghost`, `.sp`.
- Design: `assets/024-screens-mock.html` (three states, light row over dark row). `docs/needed-screens.md` row set to `done`.
- Tests: `saveFailed.test.tsx` (12), `saveFailedWindow.test.tsx` (5), `tests/e2e/saveFailed.spec.ts` (3 Playwright), Rust `a_read_only_project_fails_the_save_and_close_anyway_leaves_a_rescue_snapshot` (real read-only folders, `rescue/Book/` snapshot).

## Decisions

| # | Question | Options | Choice | By |
|---|---|---|---|---|
| 1 | Flush stopped by a conflict: show Save failed? | show both dialogs / conflict dialog only | Conflict dialog only; it owns the problem | implementer |
| 2 | Retry succeeds while a close was stopped: resume the close? | resume / just close the dialog | Close the dialog only; the user presses close again | implementer |
| 3 | How to dismiss without acting | Keep editing only / plus Escape | Both; auto-save keeps retrying, status bar stays `Not saved` | implementer |
| 4 | After Save a copy succeeds | close dialog / keep open with the path | Keep open and show the path; the Document is still unsaved | implementer |
| 5 | How Close anyway closes | window close / `project_close` | `project_close` after `snapshot_write(..., CloseAnyway)` succeeds | implementer |
| 6 | `flush-timed-out` with a save that is only slow | wait / open dialog | Open the dialog with Close anyway; the user decides | implementer |
| 7 | Binder tests broke because the modal covers the window | add dialog dismissal to the two tests / make dialog non-modal | Dismiss with Keep editing in the tests; the dialog stays modal like the other dialogs | implementer |
| 8 | Done test on the built app | tauri-driver / narrow | Narrowed as in 017 and 023: Vitest, Playwright and a real-disk Rust test cover it | implementer |

## Audit

Round 1, Claude seat: APPROVE 8, two minor problems.

- Declined: the Rust test returns early when run as root (folder permissions are ignored there). I added a skip message to its output; the test cannot prove anything as root.
- Declined: the dialog and the rescue snapshot are not shown together on one real folder. This is the Done test narrowing (decision 8); the check moves to a built-app ticket.

## Checks

tsc, biome and clippy clean. Vitest 274 pass (Chromium), Playwright 26 pass (Chromium), `cargo test --workspace` passes. WebKit was not run here.
