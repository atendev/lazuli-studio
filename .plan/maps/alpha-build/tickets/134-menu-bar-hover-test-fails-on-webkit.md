---
type: task
blocked_by: []
---

## Question

Why is the View menu open in the "first popup row the pointer enters from outside" test of `MenuBar.behaviour.test.tsx` on CI WebKit, after Alt+F opened File?

## What is known

- CI run 50699123901: line 304 cannot find the Quit row; the ARIA tree shows View expanded.
- Earlier tests in the file click "View", so the real mouse rests there.

## Done when

- [x] The cause is named and the test passes on CI WebKit.

## Answer

The likely cause is the real mouse resting on "View" from an earlier test, with WebKit firing a hover there after the test left keyboard mode. `setup()` now hovers the Name field. The test passes on CI WebKit. The cause is inferred from that, not observed directly.
