---
type: task
blocked_by: []
assets: ["131-check-where-focus-lands-after-delete-on-a-binder-trash-row-report.md"]
claimed_by: wfm-alpha-build-master-1797990566
---

## Question

Do the Binder's arrow keys keep focus on the tree when the selection reaches a Document, and if not, how should they?

## What is known

- Surfaced by [131](./131-check-where-focus-lands-after-delete-on-a-binder-trash-row.md): arrow keys lose focus to the editor when they reach a Document. 131 fixed only Documents in the Trash, which no longer take focus.
- The Binder keeps focus on the tree through `aria-activedescendant` (122, 083).

## Done when

- [ ] Arrowing through the Binder across several Documents stays in the tree, with a Vitest test, and a way to move into the editor still works.
