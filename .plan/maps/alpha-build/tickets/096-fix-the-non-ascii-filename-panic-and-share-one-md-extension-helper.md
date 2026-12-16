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

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.
