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

- [ ] The cause is named and the test passes on CI WebKit.
