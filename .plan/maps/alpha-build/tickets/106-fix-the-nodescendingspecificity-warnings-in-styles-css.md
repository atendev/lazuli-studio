---
type: task
blocked_by: []
assets: ["079-apply-the-074-corners-window-edge-and-inputs-in-the-app-report.md"]
claimed_by: wfm-alpha-build-master-1797496533
claimed_at: 2026-12-17T08:36Z
---

## Question

Can the `noDescendingSpecificity` warnings in `apps/desktop/src/styles.css` be cleared?

## What is known

- [Apply the 074 corners, window edge and inputs in the app](079-apply-the-074-corners-window-edge-and-inputs-in-the-app.md) left 10 warnings, up from 5 at its base. See its [report](../assets/079-apply-the-074-corners-window-edge-and-inputs-in-the-app-report.md).
- Overlaps with [Split styles.css by feature](103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md), which may remove them as a side effect.

## Done when

- [ ] `biome ci` reports no `noDescendingSpecificity` warning, with no change to how any control looks.
