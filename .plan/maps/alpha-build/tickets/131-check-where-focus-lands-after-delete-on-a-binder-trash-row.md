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

- [ ] The behaviour is checked in a real browser (isolated virtual KWin or localhost page), and fixed with a Vitest test if Delete is lost.
