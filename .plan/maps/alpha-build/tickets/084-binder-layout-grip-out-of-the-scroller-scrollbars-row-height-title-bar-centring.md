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
