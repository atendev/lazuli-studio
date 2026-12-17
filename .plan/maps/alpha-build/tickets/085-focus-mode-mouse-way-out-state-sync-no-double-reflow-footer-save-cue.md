---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T08:10Z
---

## Question

Can focus mode be left with the mouse, stay in sync with the menu, reflow the text column once, and show a save cue in the footer?

## What is known

- Findings F46-F49, F72, F80 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- Focus mode snaps with no chrome cross-fade (F80 wins over F46); the F46 fix is to stop the double reflow. Typewriter scroll and dimming are later, per `docs/v010-scope.md`. F48 is unconfirmed live. Design-system group 6.
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [ ] Findings F46-F49, F72, F80 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Answer

F46, F47, F48, F49 (a to d) and F72 fixed; F80 kept as snap, F49e left as is. Mouse way out: `FocusReveal` overlay (8px top strip, 120ms in, 600ms out, Leave focus mode button, keys never reveal it). State sync: window resize plus `isFullscreen` leaves focus mode when the OS leaves full screen (untested live on Plasma). One reflow: the text column is pinned across the layout and window change. Footer shows failed/conflict and link notes. Group 6 tokens are in `:root`. Report: assets/085-...-report.md.

Decisions: focus mode: reveal overlay, pinned column, resize-based sync, footer cue for problem states only; group 6 tokens moved to :root.

Timing: wall 7m, active 7m, user 0s, wait 0s, blocked 0s | setup 6m, audit 1m (2 rounds) | tools 41 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 139k | cost $1.51 sonnet-5-5 + $0.01 haiku-5-5
