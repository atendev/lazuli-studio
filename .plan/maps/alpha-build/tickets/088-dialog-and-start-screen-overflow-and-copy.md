---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797489039
claimed_at: 2026-12-17T06:50:43Z
---

## Question

Can dialogs and the Start screen handle long names and errors, cap their height with a scrolling middle, and use clearer copy (Open failed, Action failed, Empty trash, project-file notice, missing pane)?

## What is known

- Findings F50, F51, F57-F61, F65, F66 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- Design-system groups 2 and 7 (wrapping rule, `max-height`, empty-state pattern).
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [ ] Findings F50, F51, F57-F61, F65, F66 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.
