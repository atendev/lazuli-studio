---
type: task
blocked_by: []
assets: [053-webkitgtk-harness]
---

## Question

WebKitGTK keeps its smooth scroll gliding after the mouse button goes down. A click in that moment that moves by a pixel or two selects the text that slid past: 300 to 1400 characters in the 10k-word chapter. Should a press in the text stop the scroll, and can it?

## What is known

- Found while fixing ticket 053, with `run.sh click-mixed.py` (the `focused` cases). It needs a click within about half a second of a fast wheel scroll. The user has not reported it.
- A stray key would replace the selection, the same risk as 053, but Undo brings it back.
- Not tried: writing `scrollTop` back to itself on `mousedown`, which may cancel the glide.

## Done when

- [ ] **Done test:** `click-mixed.py` leaves a caret, or at most a few characters, for every `focused` case.
