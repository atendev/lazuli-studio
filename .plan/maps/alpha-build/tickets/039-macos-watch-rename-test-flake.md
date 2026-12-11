---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1796956780
claimed_at: 2026-12-11T03:22:48Z
---

## Question

Make `an_outside_rename_keeps_the_open_document_on_its_item` in `crates/lazuli-core/tests/watch.rs` stable on macOS CI.

## Decisions used

- [Core watcher](./010-core-watcher.md): a 200 ms debounced watcher with a poll fallback. Test rules from the map notes: assert settled end states and assume the platform's own event timing.

## Tests

- The test passes on macOS CI over several runs without a rerun, and still fails if the watcher stops following a rename.

## Done when

- [ ] The test no longer depends on FSEvents timing (a longer settle window, a nudge such as touching the parent folder, or an assertion on the settled end state), and the cause is written in the ticket's Answer.

## Notes

Surfaced by the batch 10 push to `main` (run 48562362530): the macOS job timed out waiting for the rename after 30 s, and a rerun of the same commit passed. That batch changed no `lazuli-core` code. Low priority: take it with any batch that has a free slot.
