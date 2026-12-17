---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_at: 2026-12-17T10:58:00Z
---

## Question

Can dialogs, scrims, chevrons, link notes, the Find card and the save status use the motion tokens, with reduced motion honoured?

## What is known

- Findings F04, F06, F29, F70, F71, F73, F74, F76, F81, F82, F86 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- Design-system group 9 (motion tokens). Rule: no motion on keyboard-triggered actions, hover or drag indicators. Reconciled: context menu is opacity-only (F76), Binder rows are static (F77 wins over F29), and focus mode snaps (F80). There are only three CSS transitions and no keyframes today.
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [ ] Findings F04, F06, F29, F70, F71, F73, F74, F76, F81, F82, F86 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | implement 1m, audit 1m (1 round) | tools 30 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 103k | cost $0.92 sonnet-5-5 + $0.01 haiku-5-5

## Answer

Yes. Dialogs and scrims enter on `--lz-duration-*` with `@starting-style` (scrim fade, dialog opacity and scale `--lz-scale-enter`), `--lz-scrim` and `--lz-scale-enter` moved from the scoped 078 block into `:root` with dark and reduced-motion values, the Binder chevron uses the fast token, the link note fades out over its last 240ms, and a failed or conflicted save colours the footer status. F71, F76 and F86 were already done by earlier tickets; F29 stays static (F77), and its scroll-into-view is skipped because the rename field's autofocus already scrolls the row into view. Tests are in `motion.test.tsx`. Mocked Playwright, WebKit and the smoke suite did not run on this host. Report: [094-motion-pass-report.md](../assets/094-motion-pass-report.md).
