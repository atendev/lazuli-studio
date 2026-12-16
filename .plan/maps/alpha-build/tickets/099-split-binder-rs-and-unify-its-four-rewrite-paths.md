---
type: task
blocked_by: ["096"]
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797425913
claimed_at: 2026-12-16T13:30:00Z
---

## Question

Can `binder.rs` (1127 lines) split into `tree.rs` and `trash.rs`, with one `rewrite(op, from, to, fs_step, undo, mutate)` that owns journal and rollback order?

## What is known

- Findings B1, A4 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- B1: `item_rename` (466-540), `item_move` (544-596), `item_trash` (598-649) and `item_put_back` (651-726) each do `begin_rewrite`, the fs step, `abort_rewrite` on error, `snapshot()`, a binder mutation, `commit(undo)` and `settle_rewrite`. `Dest { section, chain }` is built by hand four times. Add `Loc::dest()`, move the tree types (lines 1-300) to `tree.rs` and trash handling to `trash.rs`. Saves 100-130 lines. Medium risk: rollback order is subtle.
- A4 (journal part): `crates/lazuli-core/src/journal.rs:220-224` has a `#[cfg(debug_assertions)]` env check that exits the process inside the rewrite path. Inject the crash through a test seam instead. `begin_rewrite` hashes only changed Documents.
- Blocked by [096](./096-fix-the-non-ascii-filename-panic-and-share-one-md-extension-helper.md), which edits the same extension code.
- Tests first on temp folders; the journal and crash tests must keep passing.

## Done when

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.
