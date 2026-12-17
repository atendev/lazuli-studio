---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797489039
claimed_at: 2026-12-17T06:50:43Z
---

## Question

Can Binder rows take keyboard focus with a visible state, have tooltips, and show a quiet empty-section row?

## What is known

- Findings F20, F25-F27, F67 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- Design-system groups 3 and 7 (focus-visible row state, empty-state pattern). F15, F27, F60 and F67 are different empty states and stay separate.
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).

## Done when

- [ ] Findings F20, F25-F27, F67 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Answer

Yes. F20, F25, F26, F27 and F67 are fixed in the Binder: Home/End, typeahead, Left-to-parent, Enter toggles a Folder (F2 renames), `aria-activedescendant`, an inset ring on the keyboard row, active and inactive selected fills (`--lz-bg-selected-inactive` moved to `:root`), no hover on section headers, a title tooltip only on cut-off names, an indent cap, and quiet "Nothing here yet" / "Trash is empty" drop-target rows. Skipped: Delete or Put Back key on Trash rows (no accelerator in scope) and the EditorPane "UTF-8 / 16 MB" copy (outside Binder files). Report: [083 report](../assets/083-binder-keyboard-row-focus-tooltips-and-empty-rows-report.md).

Timing: wall 7m, active 7m, user 0s, wait 0s, blocked 0s | implement 5m, audit 2m (1 round) | tools 34 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 124k | cost $1.50 sonnet-5-5
