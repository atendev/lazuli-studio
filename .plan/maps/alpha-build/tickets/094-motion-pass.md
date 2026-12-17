---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797504995
claimed_at: 2026-12-17T10:58:00Z
---

## Question

Can dialogs, scrims, chevrons, link notes, the Find card and the save status use the motion tokens, with reduced motion honoured?

## What is known

- Findings F04, F06, F29, F70, F71, F73, F74, F76, F81, F82, F86 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- Design-system group 9 (motion tokens). Rule: no motion on keyboard-triggered actions, hover or drag indicators. Reconciled: context menu is opacity-only (F76), Binder rows are static (F77 wins over F29), and focus mode snaps (F80). There are only three CSS transitions and no keyframes today.
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [ ] Findings F04, F06, F29, F70, F71, F73, F74, F76, F81, F82, F86 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.
