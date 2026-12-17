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

- [ ] Findings F12-F15 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Handoff

Branch `t3/binder-context-menu-clamp-keyboard`. Context hit 153k. Tag `wfm-alpha-build-080-1797467793`.

**Done (wip commit, audit round 1 used):** `ContextMenu.tsx` (clamp via `contextMenuModel.ts`, focus into menu, arrows/Home/End/type-ahead, Enter/Space, Escape/Tab, `data-active` single highlight, closers: resize, blur, tree scroll, contextmenu elsewhere, disabled items), Binder wiring (Shift+F10/ContextMenu key, focus return to tree or "+" button, "+" menu now fixed under the button via `alignEnd`, nested Trash disabled "Put Back (inside a trashed folder)", Empty Trash disabled when empty), `menu.css` (opacity fade via `@starting-style`, data-active rule; old `.menu:not(.app):hover` removed, no other user), tests in `Binder.test.tsx` and `contextMenuModel.test.ts`. 38 Binder tests plus model tests pass on Chromium, tsc passes. Light/dark screenshots checked (in session scratchpad, not kept).

**Council r1 (two seats, Claude + Gemini):** claude haiku DISAPPROVE 7: blocking "+" menu may be clipped by scrolling `.tree` (rebutted: no transform/filter/contain in binder css; test added that elementFromPoint hits the item); minor Ctrl+key leaking to tree (fixed: `onKey` ignores events from inside `role=menu`, test added); minors declined: removed global hover rule (no other `.menu:not(.app)` user), role=menu inside role=tree, no exit fade (design says none). Gemini seat was cancelled before replying; its r1 verdict is missing.

**Left, in order:** 1) uncommitted-after-this: run `deslop` skim; 2) council round 2 (continues counting at round 2): send claude seat the ledger rows above + changed hunks, and a fresh gemini seat the full diff (`git diff wayfinder/alpha-build-master`); 3) fix any findings; 4) write decision report to `.plan/maps/alpha-build/assets/080-...-report.md`, commit; 5) run all local gates (cargo fmt/clippy/test, bun test scripts, contrast.ts, tsc, biome ci (8 known warnings), vitest: 654 + new); 6) Timing close (`wf-time.py close`), delete this Handoff section, push, return DONE.

**Read first:** `apps/desktop/src/ContextMenu.tsx`, `Binder.tsx`, `contextMenuModel.ts`, `Binder.test.tsx` (new tests after "the context menu shows the right entries").
