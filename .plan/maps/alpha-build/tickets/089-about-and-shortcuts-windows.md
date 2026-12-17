---
type: task
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797467793
claimed_at: 2026-12-17T00:37:08Z
---

## Question

Can About and Shortcuts get a version fallback, a close control, and a tidy heading and layout?

## What is known

- Findings F62-F64, F68 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F68 is grouped here although it is a separate surface. F64 also uses the row-size tokens (design-system group 8).
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [ ] Findings F62-F64, F68 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.
