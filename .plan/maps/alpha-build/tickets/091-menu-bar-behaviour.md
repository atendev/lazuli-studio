---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797467793
claimed_at: 2026-12-17T00:37:08Z
---

## Question

Can the menu bar keep one highlight, handle submenu hover and edges, preload state, support type-ahead, and stop disabled rows hovering?

## What is known

- Findings F30-F38 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F37 is unconfirmed live. Menu bar popups stay instant (F75). Design-system group 4 (menus) and the armed state (F33).
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [x] Findings F30-F38 are fixed in the app (or each skipped one is named with the reason).
- [x] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Resolution

Done on branch `t3/menu-bar-behaviour-091`. F30-F38 are fixed: one `data-active` highlight, a 150ms submenu grace, disabled rows with no hover, an armed fill, a popup that paints only after `menuState` loads (refreshed on mount, focus, project change and after each command), first-letter type-ahead, a 28px row token with SVG chevron and tabular kbd, popup and submenu fitting through `useMenuPointer` and `placeSubmenu`, and a dim fade. Council: two seats, round 2, claude 8, gemini 8. Report: [091-menu-bar-behaviour-report.md](../assets/091-menu-bar-behaviour-report.md).

Timing: wall 13m, active 13m, user 0s, wait 26s, blocked 0s | implement 6m, audit 5m (1 round), fix 1m | tools 80 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 156k | cost $2.99 sonnet-5-5 + $0.02 haiku-5-5
