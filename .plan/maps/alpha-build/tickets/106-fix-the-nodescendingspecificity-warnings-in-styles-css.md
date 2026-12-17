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

- [x] `biome ci` reports no `noDescendingSpecificity` warning, with no change to how any control looks.

## Answer

Yes. Seven warnings remained (binder, dialogs, menuBar, titleBar css), now zero. Pure rule reorders, each crossing rules that share no property; computed styles proved identical old vs new in Chromium across 9 focus states. Report: [106 report](../assets/106-fix-the-nodescendingspecificity-warnings-in-styles-css-report.md).

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | implement 1m, audit 1m (1 round) | tools 23 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 88k | cost $0.67 sonnet-5-5 + $0.01 haiku-5-5
