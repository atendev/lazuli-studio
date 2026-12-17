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
