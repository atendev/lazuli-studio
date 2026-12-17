---
type: task
blocked_by: []
assets: ["091-menu-bar-behaviour-report.md"]
claimed_by: wfm-alpha-build-master-1797489039
claimed_at: 2026-12-17T06:31:12Z
---

## Question

Can the first menu popup row the pointer enters from outside the menu light up while the menu is in keyboard mode?

## What is known

- [091](./091-menu-bar-behaviour.md) kept one `data-active` highlight for pointer and keyboard. `takeOver` in `useMenuShortcuts.ts` clears keyboard mode on a real `mousemove` or `mousedown`, but a pointer that enters a popup row from outside the menu while the menu is in keyboard mode does not light that row until the next row (known edge in the 091 report).
- Not seen live; found by the council in round 1 and kept as a known edge.

## Done when

- [ ] The first row entered from outside the menu lights as soon as the pointer moves in it, in keyboard mode, with a Vitest test.
- [ ] The behaviour is unchanged for keyboard navigation and for the other 091 cases.
