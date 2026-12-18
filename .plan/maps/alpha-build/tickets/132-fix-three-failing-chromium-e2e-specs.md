---
type: task
blocked_by: []
assets: ["126-remove-one-trash-item-for-good-report.md"]
claimed_by: wfm-alpha-build-master-1797504995
claimed_at: 2026-12-17T15:20:00Z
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

- [ ] The cause of each failure is named, and each is fixed in the app or the spec (with the reason).
- [ ] The full Chromium e2e suite passes; the other local gates still pass.
