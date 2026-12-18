---
type: task
blocked_by: []
assets: ["126-remove-one-trash-item-for-good-report.md", "132-fix-three-failing-chromium-e2e-specs-report.md"]
---

## Question

Why do three mocked Playwright specs fail on Chromium, and can they pass again with the right fix (app or test)?

## What is known

- Playwright runs on this host with `LAZULI_BROWSER=chromium bunx playwright test` in `apps/desktop` (59 pass, 3 fail); only WebKit and the smoke suite do not run. Earlier batch notes saying Playwright could not run were wrong.
- `tests/e2e/flows.spec.ts` "Delete on a Trash row asks, then removes only that row" (added by 126): pressing Delete never shows the dialog named "Remove this item?". This may be a real app bug, since the Vitest tests pass.
- `tests/e2e/saveFailed.spec.ts` "Show in folder appears after Save a copy and reveals that copy": `reveal_saved_copy` is called with args, the test expects none.
- `tests/e2e/savefailedPage.spec.ts` "the helpers read the Save failed dialog…": buttons read `["Save a copy…","Keep editing","Retry"]`, the test expects `["Keep editing","Save a copy…","Retry"]`.
- Unknown whether the last two failed before this run (base `b0cf8d8`) or came from 094, 126 or 127. Check with a clean worktree of `b0cf8d8` before deciding which side to fix.

## Done when

- [x] The cause of each failure is named, and each is fixed in the app or the spec (with the reason).
- [x] The full Chromium e2e suite passes; the other local gates still pass.

Timing: wall 4m, active 4m, user 0s, wait 0s, blocked 0s | implement 4m | tools 23 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 86k | cost $0.67 sonnet-5-5 + $0.28 opus-5-5

## Answer

All three were spec/mock faults; the app is right. Failures 2 and 3 predate 094, 126 and 127 (they fail on `b0cf8d8`). (1) Delete on a Trash row: clicking opens the document and focus moves to the editor, so Delete never reaches the Binder; the spec now presses Delete on the tree, and the e2e mock gained a `trash_remove` handler that emits `binder-changed`. (2) `reveal_saved_copy` records `{}` args, not undefined. (3) The "Save a copy…" link sits above Keep editing and Retry by design. Chromium Playwright: 62 pass; all other local gates pass. Report: assets/132-fix-three-failing-chromium-e2e-specs-report.md

Decision: three failing Chromium e2e specs were spec/mock faults, fixed in the specs (Delete is pressed on the tree, mock handles `trash_remove`); no app change.
