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

## Handoff

Branch `t3/release-project-lock-reconcile-scan`. Context limit hit after council round 2; next audit is round 3.

Done (all in `crates/lazuli-core/src`, committed as `wip:`):
- `reconcile.rs`: `Project::reconcile_snapshot` / `Snapshot::scan` (no Project state) / `Project::reconcile_apply` (refuses with `None` if `rev`, binder or index moved). `reconcile_with` = snapshot (eager_create) + scan + apply. Step 7 dir creation deferred to apply for unlocked scans, rolled back if a later create fails. 4 unit tests.
- `project.rs`: `rev: AtomicU64`, `bump_rev()`/`rev()`; bumped in `write_binder`, `set_base` (document.rs), trash_empty removal, `index_reload`, `binder_outside_reload`, `load`.
- `watch.rs`: `process` holds one guard through reload, reconcile, `missing_events`, `BinderChanged`, `changed_event`; `reconcile_scanning` scans unlocked (`RECONCILE_SCANS`=3, last attempt locked `reconcile_with`); a reloaded external binder reconciles under the lock.
- Measured on 3000 files: lock hold 406 ms before, ~6 ms after (snapshot 0.7 ms + apply 5 ms).
- Gates passed locally: fmt, clippy -D warnings, cargo test --workspace (446 pass).

Council (two seats, gpt skipped: Copilot credits 18): round 1 claude 6 DISAPPROVE, gemini 5 DISAPPROVE (blocking: ABA, scan error not retried, split lock windows; all fixed). Round 2: claude 7 APPROVE, gemini 8 APPROVE, nothing blocking. Since then I fixed gemini's non-blocking items 2 and 3 and claude's doc wording. Gate needs claude seat >= 8: run a round 3 confirm (claude seat on changed hunks).

Declined minor: apply does not bump rev for index-only apply; section-dir `create_dir_all` in unlocked scan; no direct test for `reconcile_scanning`.

Left: deslop pass on diff (base `main`... branch cut from the master branch), round 3 audit, decision report at `.plan/maps/alpha-build/assets/097-...-report.md`, wf-time close, record resolution (delete this section), commit, push (no force), return DONE with Decisions line.
Read first: `git diff main --stat`, reconcile.rs lines 90-180, watch.rs `process` and `reconcile_scanning`.
