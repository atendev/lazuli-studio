# Ticket 099 decision report

Ticket: split `binder.rs` and unify its four rewrite paths. Branch `t3/split-binder-rs-unify-rewrite-paths-1`, base `b9bd74a`.

## Decisions

1. **Where the seam goes.** Question: how to split the 1114-line `binder.rs`. Options: tree types in `binder/tree.rs` and trash handling in `binder/trash.rs`, with rename, move and the shared driver staying in `binder.rs`; or move every operation into its own file. Choice: the first, as the ticket names. Public paths stay the same through re-exports, so no caller changed. By: implementer. Audit: round 1 and 2 approved.
2. **One `Project::rewrite(op, from, to, fs_step, undo, mutate)`.** Question: how to unify the four paths. Options: one closure-driven private method; a trait per operation. Choice: the method, as the ticket names. Order is kept exactly: `begin_rewrite`, `fs_step` (journal dropped on error), `mutate_and_commit` (undo and tree restore on a failed `binder.json` write), `settle_rewrite`. By: implementer. Audit: approved, rollback order checked against the removed code.
3. **Same-parent reorder.** Question: should reorder go through `rewrite`. Choice: no. It never had a journal or an fs step, so it uses `mutate_and_commit` only. Keeps behaviour unchanged. By: implementer.
4. **`Loc::dest()` and `Dest::top()`.** Replace the four hand-built `Dest { section, chain }`. By: implementer.
5. **Crash seam instead of env check in core.** Question: how to remove the `cfg(debug_assertions)` env check inside `journal.rs`. Options: a test hook on `Project` (`set_rewrite_probe` with `RewriteStage`); a cargo feature. Choice: the probe, and the CLI installs it under `cfg(debug_assertions)` from the same two env vars, so the existing crash tests keep working with no change to how they drive the binary. By: implementer.
6. **Tests first.** Six rollback tests (rename, folder rename with text file, move, reorder, trash, put back) force a failed `binder.json` write and assert the tree and disk (journal included) are back. One probe-order test in `tests/links.rs`. Round 2 mutation check found the put-back test did not fail when `abort_rewrite` stopped dropping the journal: trash had rewritten the link to the short form `[[Target]]`, so put back had no link to rewrite and no journal. The test now writes `[[Trash/Target]]` after the trash. All four journal-owning tests then fail under the mutation.
7. **`begin_rewrite` hashes only changed Documents.** The ticket asks for this. It was already true at base (it still reads every Document). No change made.
8. **B1 `snapshot()` candidate binder idea.** Not done, left out of scope to avoid a behaviour change in a medium-risk area. Not surfaced as a ticket.

## Audit

- Round 1: Claude seat (haiku) APPROVE 8, Gemini APPROVE 8, GPT skipped (Copilot credits 18). No blocking problems.
- Round 2 (confirming, whole change, fresh seats): Claude seat (haiku) APPROVE 8, Gemini APPROVE 8, GPT skipped. No blocking. Gemini's minor (the `fs_step` failure path had no test) was fixed with `a_failed_disk_rename_drops_its_journal_and_leaves_the_tree`, mutation-checked. Claude's two minors were the already-declined ones below.
- Minor fixed: narrowed `pub(super)`, path link `[[Manuscript/Target]]` in the rollback tests, helper doc, put-back test link.
- Minor declined: the CLI installs the probe after open-time recovery (no test crashes in recovery); `set_rewrite_probe` is public in release builds (the point is no env read in core); the no-op probe is boxed when the env is unset.

## Gates

Run locally and green: `cargo fmt --check`, `cargo clippy`, `cargo test --workspace`, the `bindings.ts` diff, `bun test scripts`. Not run: nextest (not installed on this host), tsc, Biome, WebKit gates and the smoke suite (no front-end change). No CI run started.

## Size

`binder.rs` 1114 → 611 lines, plus `tree.rs` 317 and `trash.rs` 236. The total is higher than before (1164) because of file headers, re-exports and the new probe and doc comments. The ticket's "saves 100-130 lines" estimate came from the four rewrite bodies; those shrank, but the split itself adds structure.

## Notes for the ticket text

Ticket said 1127 lines; base was 1114.
