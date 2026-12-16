---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797425913
claimed_at: 2026-12-16T13:03:00Z
---

## Question

Can a name like `éé.x` stop panicking in binder operations and the watcher, with one `document_ext` helper in `names.rs`?

## What is known

- Findings A1 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- `crates/lazuli-core/src/binder.rs:962-965` (`has_document_ext`) and `crates/lazuli-core/src/watch.rs:493-495` (`is_markdown`) slice `name[len-3..]` with no char-boundary check, so a cut inside a character panics, in binder operations and in the watcher thread. `links.rs:43-50` already guards.
- The `.md` rule is repeated in four places. Move: one `document_ext` helper in `names.rs` using `str::get(len-3..)`, called from all sites. About 15 lines saved.
- Test first (`tdd`): a proptest or a case with a multibyte name.
- The [architecture review](../assets/077-architecture-review.md) candidate 1 (one rulebook for Item kind and edit legality) builds on this helper; keep this ticket to the panic and the shared helper.

## Done when

- [x] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [x] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.

## Answer

Yes. `names.rs` now holds `DOCUMENT_EXT`, `split_document_ext` (uses `str::get`, so a cut inside a character is `None`), and the thin `has_document_ext` and `strip_document_ext` wrappers. The binder, the watcher (its private `is_markdown` is gone) and `links.rs` use them, and `snapshots.rs` and `reconcile.rs` use the constant. `éé.x` no longer panics; a test that panicked before the fix covers it, plus a proptest on the helpers. Behaviour is otherwise the same (`.md` alone is not a Markdown name in the binder and watcher; `links` still accepts an empty stem). Source is +36 -29 lines (the helpers carry doc comments) and the tests add about 35. Council round 1: claude 8, gemini 9, gpt skipped. Report: [096 report](../assets/096-fix-the-non-ascii-filename-panic-and-share-one-md-extension-helper-report.md).

Timing: wall 6m, active 5m, user 0s, wait 1m, blocked 0s | implement 3m, audit 2m (1 round) | tools 29 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 113k | cost $0.98 sonnet-5-5 + $0.01 haiku-5-5
