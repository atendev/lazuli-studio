---
type: task
blocked_by: []
---

## Question

Why does a match on the first line stay partly hidden under the Find card when the Document was scrolled down?

## What is known

- Found while working on [136](./136-stepping-up-find-test-measures-before-the-scroll.md). With the caret at the end of an 80-line Document, a match on line 1 ended at 36 to 57 px while the card covers 1 to 45 px. It stayed there.
- The app has a rule for this. A match that cannot scroll clear of the card is lifted by padding the text down (`clearOfCard` in `findPanel.ts`).

## Done when

- [x] A test shows the bug on WebKit and passes with the fix.

## Answer

An app bug. `clearOfCard` queued its check with `requestMeasure`, and CodeMirror runs those checks before it applies a pending scroll. The check saw the match where it was before the scroll, far above the window, and decided nothing was in the way. It now reads a position first, which makes CodeMirror apply the scroll, so the check sees where the match ends up. The new test failed in 6 of 6 WebKit runs without the fix and passed in 12 of 12 with it.
