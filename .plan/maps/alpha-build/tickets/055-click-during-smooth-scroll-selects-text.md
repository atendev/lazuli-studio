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

- [x] **Done test:** `click-mixed.py` leaves a caret, or at most a few characters, for every `focused` case.

## Answer

Yes on both: a press in the text should stop the scroll, and a one pixel nudge does it. `stopScrollGlide` (`scrollGlide.ts`, `f3452dc`) moves `scrollTop` by 1 px and back on a left-button `mousedown`, which cancels WebKitGTK's glide. Writing the same value back, the idea noted above, did not stop it: 9 `focused` cases still selected, up to 1,473 characters.

**Checked.** `click-mixed.py` had no `focused` case over 3 characters in the last run. An earlier run of the same fix had one at 25, with the view held still, so it came from the pointer's own 2 px move across a line. `scrollGlide.test.ts` fails without the fix. The user checked the AppImage on 2026-12-12: clicks during a fast scroll, drag and double-click selection, and drag past the window edge all behaved.

Excluded: stopping the glide on the scroll bar or outside the text, where a press cannot select.
