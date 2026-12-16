# Ticket 096 decision report

Branch `t3/fix-non-ascii-filename-panic`. Council: auto two-seat (GPT skipped, Copilot credits 18 <= 20), round 1, APPROVE.

## Decisions

1. **One helper or three.** Question: how does one `.md` rule serve three callers that differ on an empty stem (`links` accepts `.md` with an empty stem; binder and watcher refuse it)? Options: (a) a single bool helper and leave `links.rs` alone; (b) one core function `split_document_ext` returning the stem, plus two thin wrappers. Chose (b), main thread. Raw `split_document_ext` keeps the links behaviour, the wrappers keep the binder and watcher behaviour, so there is no behaviour change. It uses `str::get(len-3..)`, so a cut inside a character gives `None`.
2. **Where the constant lives.** `DOCUMENT_EXT` moved from `binder.rs` to `names.rs` (pub). `links.rs`, `snapshots.rs` and `reconcile.rs` use it instead of a `".md"` literal. Main thread.
3. **Test.** Test-first. `tests/binder.rs` reconciles a file `Manuscript/éé.x`, checks it is not a Document and renames it. It panicked at `binder.rs:964` before the fix. `tests/names.rs` adds a case table and a proptest over `\PC{0,12}`. Main thread.
4. **Watcher.** `is_markdown` is deleted and the watcher calls `names::has_document_ext`. No separate watcher test: the function is private and the shared helper is tested directly. Main thread.
5. **Line counts re-checked.** Sites matched the ticket (binder 962-965, watch 493-495, links 43-50); no drift beyond a few lines.

## Audit

- claude (haiku): APPROVE 8. gemini (gemini-4-neon): APPROVE 9, no problems. gpt: skipped.
- Declined minor 1 (claude): three public functions instead of one. The ticket says "one helper"; the three share one rule and one implementation, and each caller needs a different shape.
- Declined minor 2 (claude): `reconcile.rs` and `snapshots.rs` only use the constant, not the function. They build names and never parse one, so the constant is the shared part.

## Checks

`cargo fmt --all --check`, `cargo clippy --workspace --all-targets -D warnings` and `cargo test --workspace` pass locally. `cargo nextest` is not installed here, so the tests ran with `cargo test`. No front-end files changed; CI runs the rest on the merged batch.
