---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T07:17Z
---

## Question

Can drag and drop show a drop line that does not move rows, give drag feedback, auto-scroll near the edges, and have a keyboard move?

## What is known

- Findings F21-F24 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- Design-system group 7 (drop line pattern). Rows stay static, with no row-insert motion (F77 wins over F29).
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).

## Done when

- [x] Findings F21-F24 are fixed in the app (or each skipped one is named with the reason).
- [x] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Answer

Yes. F21: the drop line is absolute (`--lz-dropline-height`, 6px lead-in dot), moves no row, and now also shows for a bottom-half drop. F22: `effectAllowed`/`setData`/`dropEffect`, dimmed dragged row, `grab` cursor. F23: edge auto-scroll, drop mark clears on leaving the Binder, a closed Folder springs open after 600ms. F24: Alt+Up/Down/Left/Right keyboard move. Skipped with reason: Put Back by drag (no drop position means anything), Undo toast on Trash drop (no toast surface; surfaced), custom drag image. Report: [082 report](../assets/082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move-report.md).

Timing: wall 7m, active 7m, user 0s, wait 0s, blocked 0s | implement 3m, audit 3m (1 round) | tools 42 (11 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 123k | cost $1.31 sonnet-5-5 + $0.02 haiku-5-5
