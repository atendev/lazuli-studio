---
type: task
blocked_by: []
assets: ["083-binder-keyboard-row-focus-tooltips-and-empty-rows-report.md"]
claimed_by: wfm-alpha-build-master-1797499007
claimed_at: 2026-12-17T09:17Z
---

## Question

Can a Trash row in the Binder take a Delete key to remove it for good and a key to Put Back?

## What is known

- Surfaced by [083](./083-binder-keyboard-row-focus-tooltips-and-empty-rows.md). No accelerator for either is in `docs/v010-scope.md`, so 083 left it out. Settle the keys (and whether Delete asks first) before building.

## Done when

- [ ] A focused Trash row has a documented key for Put Back and one for removing it, matching the scope table and `docs/formatting-shortcuts.md` style.
- [ ] Vitest tests cover both keys.

## Answer

Put Back is Backspace on a top-level Trash row (nested rows do nothing, as in the menu, which now shows the hint). Delete on any Trash row opens the existing Empty Trash dialog, which asks first with focus on Cancel. The core has no remove-one command, so Delete empties the whole Trash; a per-Item remove is a follow-up. Documented in `docs/v010-scope.md`; two Vitest tests cover both keys. Report: [report](../assets/112-delete-and-put-back-keys-on-binder-trash-rows-report.md).

Timing: wall 4m, active 4m, user 0s, wait 0s, blocked 0s | implement 35s, audit 4m (2 rounds) | tools 22 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 96k | cost $0.76 sonnet-5-5 + $0.01 haiku-5-5
