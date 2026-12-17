---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797464179
claimed_at: 2026-12-17T00:06:51Z
---

## Question

Can the Find card keep a stable count width with accessible text, show the replace row sensibly, manage focus, lift in focus mode, mark the current match, and disable buttons correctly?

## What is known

- Findings F08, F39-F45 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F43 is unconfirmed live. Design-system group 5 (Find card tokens, `--lz-highlight-search-current`).
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.

## Done when

- [ ] Findings F08, F39-F45 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.
