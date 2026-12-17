---
type: task
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797467793
claimed_at: 2026-12-17T05:58:23Z
---

## Question

Can `Modal` trap focus, return it to the opener on close, handle a focused button that becomes disabled, and close on Escape wherever focus is?

## What is known

- Findings F05, F69 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F05: `Modal` has no focus trap and does not return focus; Escape works only while focus is inside the dialog.

## Done when

- [ ] Findings F05, F69 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.
