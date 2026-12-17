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

- [x] The first row entered from outside the menu lights as soon as the pointer moves in it, in keyboard mode, with a Vitest test.
- [x] The behaviour is unchanged for keyboard navigation and for the other 091 cases.

Timing: wall 11m, active 11m, user 0s, wait 0s, blocked 0s | setup 1m, audit 9m (3 rounds) | tools 40 (10 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 116k | cost $1.11 sonnet-5-5 + $0.02 haiku-5-5

## Resolution

Done. After `takeOver` on a real `mousemove`, `useMenuShortcuts.onMove` calls `hoverAt(target)`; `MenuBar.hoverAt` lights the entered row or sub-row through `hoverRow(i, entry, true)` or `hoverSubRow(j)`, with no submenu grace on that move. The first mousemove ever now counts as moved. Four Vitest tests in `MenuBar.behaviour.test.tsx`. Report: [110 report](../assets/110-light-the-first-menu-popup-row-the-pointer-enters-in-keyboard-mode-report.md).
