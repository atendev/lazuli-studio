---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797489039
claimed_at: 2026-12-17T06:50:43Z
---

## Question

Can Binder rows take keyboard focus with a visible state, have tooltips, and show a quiet empty-section row?

## What is known

- Findings F20, F25-F27, F67 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- Design-system groups 3 and 7 (focus-visible row state, empty-state pattern). F15, F27, F60 and F67 are different empty states and stay separate.
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).

## Done when

- [ ] Findings F20, F25-F27, F67 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.
