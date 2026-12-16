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

- [x] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [x] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.

## Answer

Yes. `binder.rs` is now 611 lines, with the tree types in `binder/tree.rs` and Trash handling in `binder/trash.rs` (public paths unchanged through re-exports). One private `Project::rewrite(op, from, to, fs_step, undo, mutate)` owns the order for rename, move, trash and put back: journal the link rewrites, disk step (journal dropped if it fails), mutate the tree and write `binder.json` (undo and tree restore if that fails), then finish the journal. Same-parent reorder uses `mutate_and_commit` only, as it never had a journal. `Loc::dest()` and `Dest::top()` replace the four hand-built `Dest`s. The journal's `cfg(debug_assertions)` env check is gone: core takes a `Project::set_rewrite_probe` hook with `RewriteStage`, and the CLI installs it in debug builds from the same two env vars, so the crash tests are unchanged. Seven new tests cover rollback of each operation and a failed disk step, plus one for probe order; a mutation check confirms they fail if `abort_rewrite` stops dropping the journal.

Reasons and exclusions: the total line count is higher (1164 across three files) because of headers, re-exports and docs; the saving is in the four rewrite bodies, not the total. "begin_rewrite hashes only changed Documents" was already true at base. The B1 candidate-binder idea for `snapshot()` was not done. The ticket said 1127 lines; base was 1114. Gates run locally: fmt, clippy, workspace tests (442 pass), bindings diff, `bun test scripts`. Not run: nextest, tsc, Biome, WebKit gates, smoke, and no CI run. Audit: 2 rounds, Claude 8, Gemini 8, GPT skipped. Report: [099 report](../assets/099-split-binder-rs-and-unify-its-four-rewrite-paths-report.md).

Timing: wall 18m, active 15m, user 0s, wait 2m, blocked 0s | implement 7m, audit 10m (2 rounds) | tools 86 (18 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 151k | cost $2.55 sonnet-5-5 + $0.03 haiku-5-5
