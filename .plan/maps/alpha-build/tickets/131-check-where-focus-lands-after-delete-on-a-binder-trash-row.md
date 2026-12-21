---
type: task
blocked_by: []
assets: ["126-remove-one-trash-item-for-good-report.md"]
claimed_by: wfm-alpha-build-master-1797833313
claimed_at: 2026-12-21T06:09:13Z
---

## Question

Does Delete on a Binder Trash row still reach the Binder after a click has opened the trashed Document in the editor, and if not, how does it?

## What is known

- Surfaced by [126](./126-remove-one-trash-item-for-good.md): focus follows the selection, so after a click opens the trashed Document the Delete key may land in the editor instead of the tree, and the new remove-one dialog never opens.
- Backspace and Delete on Trash rows are in `docs/v010-scope.md`; the Binder keeps focus on the tree through `aria-activedescendant` (122, 083).

## Done when

- [x] The behaviour is checked in a real browser (isolated virtual KWin or localhost page), and fixed with a Vitest test if Delete is lost.

## Answer

No. A click opened the trashed Document and `ProjectWindow` moved focus into the editor, so Delete and Backspace were lost. A Document in the Trash no longer takes focus when it opens, so it stays on the Binder tree and both keys act on the row; a click into the editor still focuses it. Excluded: changing focus for Manuscript and Research Documents, and forwarding keys from the editor. Checked in real browsers (Chromium, and WebKit in a container). Report: [report](../assets/131-check-where-focus-lands-after-delete-on-a-binder-trash-row-report.md).

Timing: wall 10m, active 8m, user 0s, wait 1m, blocked 0s | implement 6m, audit 3m (2 rounds) | tools 54 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 139k | cost $1.57 sonnet-5-5 + $0.38 opus-5-5
