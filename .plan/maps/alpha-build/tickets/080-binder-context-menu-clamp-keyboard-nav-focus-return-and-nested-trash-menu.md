---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797467793
claimed_at: 2026-12-17T05:58:23Z
---

## Question

Can the Binder context menu stay on screen, work from the keyboard, return focus when it closes, and show the nested Trash menu?

## What is known

- Findings F12-F15 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- Binder.tsx:393 places the menu at the pointer with no clamp (F12). Context menu motion is an opacity fade with no scale (F76 wins over F14). Design-system group 4 (menus).
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).

## Done when

- [x] Findings F12-F15 are fixed in the app (or each skipped one is named with the reason).
- [x] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Resolution

F12 (clamp via `contextMenuModel.fitContextMenu`, "+" menu fixed under its button), F13 (focus into menu, arrows/Home/End/type-ahead, Enter/Space, Escape/Tab return focus, Shift+F10 and ContextMenu key), F14 (opacity fade only, one `data-active` highlight, `:active`, closers for resize, blur, scroll, outside right-click) and F15 (nested Trash shows a disabled "Put Back (inside a trashed folder)"; Empty Trash disabled when empty) are all fixed in `ContextMenu.tsx`, `Binder.tsx`, `menu.css`. Council round 3: claude 8, gemini 9 (gpt skipped, no quota). Report: `assets/080-binder-context-menu-clamp-keyboard-nav-focus-return-and-nested-trash-menu-report.md`.

Timing: wall 25m, active 25m, user 0s, wait 0s, blocked 0s | implement 14m, audit 9m (2 rounds), fix 1m | tools 88 (11 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 155k | cost $2.96 sonnet-5-5 + $0.03 haiku-5-5
