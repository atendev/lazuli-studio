---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T07:37Z
---

## Question

Can the grip leave the scroller, the scrollbars be themed, the row height use one token, and the title bar name be centred without a magic line-height?

## What is known

- Findings F02, F03, F11, F28 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F02: `.grip` at `right:-3px` inside the scroller causes a horizontal scrollbar (scrollWidth 262 > clientWidth 259). F28: a light GTK track costs 15px. Design-system groups 8 and 10. F11 depends on the 074 window edge.
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [ ] Findings F02, F03, F11, F28 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Answer

Yes. The grip now sits in `.binder` beside a new `.binder-scroll` scroller, so no horizontal scrollbar (F02). Scrollbars are thin and themed from `:root` tokens with a stable gutter (F28). Row height already used `--lz-row-height` 28px from ticket 089; a test now pins it (F03). The title bar name centres with `align-self: center` and no line-height (F11). Light and dark were checked by a Chromium test of the scrollbar colour; no WebKit or screenshot check was done on this host.

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | setup 2m, audit 1m (1 round) | tools 29 (7 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 98k | cost $0.80 sonnet-5-5 + $0.01 haiku-5-5
