---
type: task
blocked_by: []
---

## Question

Why does "a match at the end of a long Document scrolls clear of the card without a lift" in `findPanel.test.tsx` fail now and then on CI?

## What is known

- CI run 50707825613: the lift was `16.65625px`, expected none. The run before it passed.
- Typing the query searches on each letter. "l" matches the top line, under the card. A frame rendered there adds a lift that lasts until the card closes. A forced 200 ms pause reproduces it on Chromium.

## Done when

- [x] The test sets the query in one step and passes on CI WebKit.

## Answer

Typing searched on each letter, and a frame on the partial match "l" at the top line left a lift. The test now sets the query with `fill`. A forced pause reproduced the failure on Chromium. No app change.
