---
type: task
blocked_by: []
---

## Question

Why does "stepping up to an earlier match scrolls it below the card with no lift" in `findPanel.test.tsx` fail now and then on CI WebKit?

## What is known

- Two failures looked alike and were not. On `main` (run 50711485668) the lift was `16.65625px`, expected none. On the branch (run 50714749617), with the query set by `fill` as in [135](./135-find-card-lift-test-is-timing-dependent.md), the match was at -1180 px, expected 45 or more.
- WebKit runs in an Ubuntu 22.04 container with CI's packages. The branch version failed there in 2 of 3 runs, with the same number.

## Done when

- [x] Both causes are shown by a probe, not guessed.
- [x] The test passes on WebKit in repeated runs.

## Answer

Both were test faults.

- **The lift.** Ctrl+End, Ctrl+F and "l" ran before the browser drew a frame. The view was still at the top, "l" matched the top line under the card, and that line was lifted. `fill` sets the query in one step, so there is no match on "l".
- **The -1180 px.** CodeMirror selects a match at once and scrolls to it on the next frame. The test waited for "the match does not overlap the card", which is already true while the match is far off screen. It then measured before the scroll. The shared check now also wants the match on screen, and the test waits for the jump to the end before it searches.

No assertion was loosened. The probe led to an app bug in the same code, [137](./137-a-match-on-the-first-line-stays-under-the-find-card.md).
