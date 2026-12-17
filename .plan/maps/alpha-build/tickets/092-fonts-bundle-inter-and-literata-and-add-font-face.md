---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797464179
claimed_at: 2026-12-17T00:06:51Z
---

## Question

Can the app ship the faces chosen in 078 and load them with `@font-face`?

## What is known

- Findings F01 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F01 is the biggest finding: `document.fonts` is empty, `fc-list` has neither face, and every writer sees a system fallback. Build to whatever 078 decides (bundle or replace). Mind the AppImage and `.deb` size and the CSP.
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [ ] Findings F01 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.
