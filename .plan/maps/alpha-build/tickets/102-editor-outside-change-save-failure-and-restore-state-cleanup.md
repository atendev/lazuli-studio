---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797464179
claimed_at: 2026-12-16T23:36:50Z
---

## Question

Can the front-end save-state modules drop their repeated base-update, guard and reset code, and probe core errors through one typed helper?

## What is known

- Findings B7, B8, B9, B10, C3 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- B7: `editorController.ts` (560) repeats `savedText`, `hash`, `cacheCurrent()` in `applyDiskText`, `moveBase`, `rebase` and the Saved case of `runSave`; one `setBase(text, hash)`. `flush()` (line 300) is an alias of `saveNow()`. `dirty()` (371-376) and `compute()` call `doc.toString()` on equal-length keystrokes and `countWords` runs on every publish; cache them (reasoned from code, not profiled).
- B8: `outsideChange.ts` (305): `resolve` and `recreate` share one skeleton; add a private `guarded(kind, call, onOk)`. Move `diffChange`, `rebaseMerged` to `textDiff.ts` and `BusyTracker` to its own file. The epoch ordering is subtle; keep tests green.
- B9: `OutsideChangeDialog.tsx:18`, `App.tsx:33-37`, `ProjectWindow.tsx:181` and `NewProjectDialog.tsx:15` cast to probe `kind`. One `coreErrorOf(error: unknown): CoreErrorDto | null`, and type `Snapshot.error` as `CoreErrorDto`.
- B10: `saveFailure.ts:96-165`: hold `view: FailureView | null` plus `alerted` instead of resetting four to six booleans in `dismiss`, `closeStopped` and `clear`.
- C3: `restoreState.ts` finiteness checks on values already typed `number | null` (14-18, 83-92); `restoredFailed()` reads like a query but clears `first.current`; move the `flush_request` close handler to a `useCloseFlush` hook next to `useFailureEvents`.
- The [architecture review](../assets/077-architecture-review.md) candidate 3 (one owner for save state) goes beyond this ticket; no blocking.

## Done when

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.

## Resolution

Done on branch `t3/editor-outside-change-cleanup`. `setBase` replaces the repeated base updates, `flush()` is gone, `dirty()` is memoised on doc identity, `outsideChange.ts` uses a private `guarded`, and `textDiff.ts`, `busyTracker.ts` and `coreError.ts` are new. `saveFailure.ts` holds one `shown` view. `restoreState.ts` lost its finiteness checks, `restoredFailed` is `takeFailedRestore`, and `useCloseFlush` lives beside `useFailureEvents`. `countWords` already caches per doc, so it was left alone. Report: [102 report](../assets/102-editor-outside-change-save-failure-and-restore-state-cleanup-report.md).

Timing: wall 5m, active 3m, user 0s, wait 1m, blocked 0s | implement 2m, audit 2m (1 round) | tools 39 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 122k | cost $1.27 sonnet-5-5 + $0.01 haiku-5-5
