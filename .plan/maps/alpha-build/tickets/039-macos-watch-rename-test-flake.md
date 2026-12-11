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

## Answer

`an_outside_rename_keeps_the_open_document_on_its_item` now waits with `wait_until_nudging` in `crates/lazuli-core/tests/watch.rs`. Every 2 s without the end state (`item_path == Manuscript/Renamed.md`) it creates and removes `nudge.scratch` in `Manuscript/`, up to the same 30 s limit. The end-state assertions are unchanged.

**Cause (a hypothesis, not reproduced).** The only evidence is one failed macOS run (48562362530) that passed on a rerun of the same commit, with no `lazuli-core` change in that batch. The watcher acts on a rename only when the file system reports it, and the test makes exactly one rename right after the rig created its files. The macOS FSEvents backend can deliver such an event late, split or not at all, and nothing reports the rename again. The poll fallback does not cover it, because it runs only when the recursive watcher fails to start, and here the native watcher started. The test waited 30 s for an event that never came. There is no way to run macOS here, so the mechanism is inferred, not observed.

**Why the nudge fits.** A create and remove of a non-temp file under a section folder is an ordinary outside change: `absorb_event` sets `reconcile` for it, and `reconcile_with` finds a renamed Item by its content, with no rename hint needed. So any later report from the folder brings the watcher to the end state. A watcher that stops reporting or reconciling still fails.

**Checks run (Linux).** The 24 watch tests pass. The test passes 5 of 5 repeat runs. With the nudge firing every 1 ms it still passes (3 of 3 runs), so the scratch file does not disturb the quiet-period assertions. With the watcher mutated to ignore Entry events the test fails after 30 s.

**Not verified.** Several green macOS runs without a rerun can only be seen on CI. The master runs CI on the merged batch.

Excluded: a longer settle window (a dropped event never arrives, so waiting longer does not help), and `WatchHandle::recheck` (it sets only `recheck`, never `reconcile`, so it cannot follow a rename and would hide a broken watcher).

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | implement 1m, audit 2m (2 rounds) | tools 22 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 97k | cost $0.68 sonnet-5-5 + $0.01 haiku-5-5
