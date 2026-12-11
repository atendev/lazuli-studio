# Ticket 039: macOS watch rename test flake, decision report

Branch `t3/macos-watch-rename-test-flake`. Audit: single seat (Gemini weekly quota used up, Copilot credits 18 <= 20), claude seat only. Round 1 DISAPPROVE 6, round 2 APPROVE 8.

## Decisions

1. **How to stop depending on FSEvents timing.** Options: a longer settle window; touch the parent folder (a nudge); `WatchHandle::recheck`; assert only the settled end state. Chosen: a nudge. A longer window does not help when the event never arrives. `recheck` sets only `recheck`, never `reconcile`, so it cannot follow a rename and would hide a broken watcher. The nudge keeps the end-state assertion and still fails when the watcher is dead. Made by: implementer.
2. **Nudge form.** Options: touch the folder's mtime; create and remove a scratch file. Chosen: create and remove `nudge.scratch` in `Manuscript/` every 2 s inside a new `wait_until_nudging` helper, used by this test only. A folder metadata change is ignored by `absorb_event` (content-only, not Markdown). A create and remove is a structural event that sets `reconcile`, and reconcile finds a renamed Item by content. Made by: implementer.
3. **Cause wording.** One failed run and no macOS machine, so the Answer states the cause as an unreproduced hypothesis. Made by: implementer, after council round 1 problem 2.
4. **Scope.** No `lazuli-core` source change; the watcher is not touched. Made by: implementer.

## Audit

- Round 1 (claude 6, DISAPPROVE): two blocking problems. (1) macOS unverified: rebutted, since no macOS machine exists here and the master runs CI on the merged batch; the Answer now says "Not verified". (2) Cause not evidenced: fixed by writing the Answer as a hypothesis and softening the doc comment. Two minor: the Linux-only mutation check declined (it backs the "still fails" half only); the scratch file's effect on the quiet-period assertions fixed with a run at a 1 ms nudge (3 of 3 pass).
- Round 2 (claude 8, APPROVE): three minor problems. Two fixed in the Answer (poll fallback explanation, run count). The third (`classify` not read by the seat) declined: `classify` ignores only temp names, `.lazuli/` and `.git`, so `nudge.scratch` is an Entry.

## Checks

Linux: 24 watch tests pass, the target test passes 5 of 5, `cargo fmt --check` and `cargo clippy --tests` clean, a mutation (watcher ignores Entry events) fails the test after 30 s. No macOS run and no CI run were started. Several green macOS runs without a rerun remain for the master's CI.
