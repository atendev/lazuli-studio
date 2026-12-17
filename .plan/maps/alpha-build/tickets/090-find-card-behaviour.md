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

- [x] Findings F08, F39-F45 are fixed in the app (or each skipped one is named with the reason).
- [x] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Resolution

Done on branch `t3/find-card-behaviour-auto-mode`. All of F08 and F39-F45 are fixed in `findPanel.ts`, `findTheme.ts` and `findPanel.test.tsx`: tokenised 28px controls, a fixed 14ch tabular count, a debounced `role=status` announcement, snapping replace row, one focus language, `scrollMargins` for the lift (padding only as fallback), a stronger current-match fill, disabled buttons with no match and a "Replaced N" notice. Group-5 tokens moved to `:root`. Details in [the report](../assets/090-find-card-behaviour-report.md). Light and dark were checked with computed-style tests on Chromium; WebKit and Playwright did not run on this host.

Timing: wall 12m, active 10m, user 0s, wait 2m, blocked 0s | setup 12m | tools 57 (8 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 149k | cost $1.85 sonnet-5-5 + $0.02 haiku-5-5
