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

## Handoff

Branch `t3/split-binder-rs-unify-rewrite-paths`, base `b9bd74a`. Master tag `wfm-alpha-build-099-1797425913`. Work commit `c921c29` plus a follow-up `wip:` commit (minor audit fixes).

Done: `binder.rs` split into `binder/tree.rs` and `binder/trash.rs` (public paths unchanged by re-exports); `Loc::dest()`, `Dest::top()`; private `Project::rewrite(op, from, to, fs_step, undo, mutate)` and `mutate_and_commit` in `binder.rs` drive rename, move, trash and put back (same-parent reorder uses `mutate_and_commit` only, as it never had a journal); journal crash env checks replaced by `Project::set_rewrite_probe` + `RewriteStage` (journal.rs), CLI installs it under `cfg(debug_assertions)` from the same two env vars. Six rollback tests (tests/binder.rs) and one probe-order test (tests/links.rs). Local gates green: fmt, clippy, `cargo test --workspace`, bindings.ts diff, `bun test scripts` (no nextest on this host; tsc, Biome, WebKit gates and smoke not run, no front-end change).

Audit: round 1 of 5 done. Claude seat (haiku) APPROVE 8, Gemini APPROVE 8, GPT skipped (Copilot credits 18). No blocking. Minor fixed: narrowed `pub(super)`, path link `[[Manuscript/Target]]` in the rollback tests, helper doc. Minor declined: CLI probe installs after open-time recovery (no test relies on a crash in recovery); `set_rewrite_probe` public in release (the point is no env in core); no-op probe boxed when env unset.

Left, in order:
1. Mutation check found the put-back rollback test does not fail when `abort_rewrite` stops removing the journal (rename, move, trash do). Check why (does trashing rewrite the link to Trash/Target, and put back then find nothing to rewrite?); adjust the put-back test link so a journal exists, or note put back has none.
2. Run a confirming council round 2 (changed hunks: binder.rs visibility, tree.rs `list_mut`, tests/binder.rs).
3. Ticket `## Answer`; resolution notes: ticket text says 1127 lines, base was 1114; "begin_rewrite hashes only changed Documents" was already true (it still reads every Document). Surfaced: fold `Project::snapshot()` candidate-binder idea (B1) not done.
4. Decision report to `.plan/maps/alpha-build/assets/099-split-binder-rs-and-unify-its-four-rewrite-paths.md-report.md`, run the Timing close, delete this section, commit, push (no force), return DONE.

Read first: crates/lazuli-core/src/binder.rs, binder/trash.rs, journal.rs, tests/binder.rs (end of file).
