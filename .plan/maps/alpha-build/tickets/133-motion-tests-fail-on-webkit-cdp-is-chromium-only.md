---
type: task
blocked_by: []
---

## Question

Why do all seven tests in `apps/desktop/src/motion.test.tsx` fail on CI, and how should they emulate reduced motion on WebKit?

## What is known

- CI run 50699123901: `browserContext.newCDPSession: CDP session is only available in Chromium`.
- The file's `afterEach` calls `cdp()`, so every test fails, not only the reduced-motion ones.

## Done when

- [ ] The motion tests pass on CI WebKit and local Chromium.
