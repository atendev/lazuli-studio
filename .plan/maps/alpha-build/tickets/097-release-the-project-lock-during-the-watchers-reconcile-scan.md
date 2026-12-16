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

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.
