---
type: task
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797464179
claimed_at: 2026-12-17T00:06:51Z
---

## Question

Can rename behave the same on Escape and on blur, show its hint without moving rows, and stay open when the rename fails?

## What is known

- Findings F16-F19 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F16 is unconfirmed live (see the coverage notes in the findings file). F17 touches the doubled focus outline on the rename input.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).

## Done when

- [ ] Findings F16-F19 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.
