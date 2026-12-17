---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797467793
claimed_at: 2026-12-17T05:58:23Z
---

## Question

Can `Project::snapshot()` be folded into a candidate-binder write, so the rewrite path builds the new binder tree once and commits it, instead of snapshotting and mutating in place?

## What is known

- Follow-up to the B1 finding in the [thermo-nuclear review](../assets/076-thermo-review.md). Ticket [099](./099-split-binder-rs-and-unify-its-four-rewrite-paths.md) unified the four rewrite paths in one `Project::rewrite` and left this out.
- Rollback order is subtle. The journal and crash tests must keep passing, and the rollback tests added by 099 must stay green.

## Done when

- [x] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change.
- [x] If the fold does not simplify `Project::rewrite`, say so in the Answer and rule the ticket out.

Timing: wall 8m, active 6m, user 0s, wait 2m, blocked 0s | implement 4m, audit 3m (1 round) | tools 27 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 99k | cost $0.77 sonnet-5-5 + $0.01 haiku-5-5

## Resolution

The fold simplifies `Project::rewrite`. `snapshot()` is gone; `commit` takes a candidate `Binder`, writes it and swaps on success, so a failed write leaves the tree untouched and the index is no longer cloned (the `rewrite` closures never change it). `item_create` sets its index entry after the commit; reconcile apply uses the same write-then-swap. 446 tests pass; journal, crash and 099 rollback tests green. Council round 1: claude 9, gemini 10. Report: assets/108-fold-project-snapshot-into-a-candidate-binder-write-report.md.

Decisions line: `Project::snapshot()` folded into a candidate-binder write (`commit(candidate, undo)`), no index clone; reconcile apply uses the same pattern.
