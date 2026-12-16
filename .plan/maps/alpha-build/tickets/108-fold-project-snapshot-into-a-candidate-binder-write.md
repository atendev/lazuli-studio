---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
---

## Question

Can `Project::snapshot()` be folded into a candidate-binder write, so the rewrite path builds the new binder tree once and commits it, instead of snapshotting and mutating in place?

## What is known

- Follow-up to the B1 finding in the [thermo-nuclear review](../assets/076-thermo-review.md). Ticket [099](./099-split-binder-rs-and-unify-its-four-rewrite-paths.md) unified the four rewrite paths in one `Project::rewrite` and left this out.
- Rollback order is subtle. The journal and crash tests must keep passing, and the rollback tests added by 099 must stay green.

## Done when

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change.
- [ ] If the fold does not simplify `Project::rewrite`, say so in the Answer and rule the ticket out.
