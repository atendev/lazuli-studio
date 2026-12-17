---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797464179
claimed_at: 2026-12-16T23:36:50Z
---

## Question

Can the watcher scan the disk without holding the Project lock, and apply the result under a short lock that re-checks the binder version?

## What is known

- Findings A2 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- `crates/lazuli-core/src/watch.rs:316-385`: `process` takes `lock(&self.project)` and calls `reconcile_with` inside it, so a disk scan and hashing block saves and renames from the UI.
- Move: split reconcile into a scan that needs no lock and a short locked apply that re-checks the binder version. Medium risk: the window between scan and apply.
- The lock cost was reasoned from code and not profiled; measure before and after.

## Done when

- [x] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [x] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.

## Resolution

The watcher scans the disk without the Project lock and applies the result under a short lock. `Project` carries a `rev` counter bumped on every binder, hash-cache and Document-base write; `reconcile_apply` refuses a scan if `rev`, the binder or the index moved, and the watcher rescans up to three times, the last under the lock. Lock hold on 3000 files fell from about 406 ms to about 6 ms. Gates passed locally (fmt, clippy, 446 tests). Council round 3: claude 8, gemini 9, APPROVE. Report: [097 report](../assets/097-release-the-project-lock-during-the-watchers-reconcile-scan-report.md).

Timing: wall 23m, active 16m, user 0s, wait 6m, blocked 0s | implement 18m, audit 4m (3 rounds) | tools 83 (10 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 153k | cost $2.57 sonnet-5-5 + $0.03 haiku-5-5
