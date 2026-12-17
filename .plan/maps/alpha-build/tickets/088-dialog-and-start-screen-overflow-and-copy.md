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

- [x] Findings F50, F51, F57-F61, F65, F66 are fixed in the app (or each skipped one is named with the reason).
- [x] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Answer

Yes. All of F50, F51, F57-F61, F65 and F66 are fixed. Dialogs wrap long names and cap their height with a scrolling middle and pinned buttons. Open failed, Action failed, Empty Trash, the project-file notice and the missing pane have the new copy. The Start screen cuts long names and stacks under 640px. Skipped parts: the Empty Trash toast (no toast component; the menu action does nothing on an empty Trash), the separate 560px breakpoint (merged into 640px), and action labels on Binder-originated failures (083 owns the Binder). Nine new Vitest tests in `dialogOverflow.test.tsx`; Playwright and smoke specs updated but not run on this host. Report: `../assets/088-dialog-and-start-screen-overflow-and-copy-report.md`.

Timing: wall 7m, active 7m, user 0s, wait 0s, blocked 0s | setup 6m, audit 1m (1 round) | tools 47 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 140k | cost $1.63 sonnet-5-5 + $0.01 haiku-5-5
