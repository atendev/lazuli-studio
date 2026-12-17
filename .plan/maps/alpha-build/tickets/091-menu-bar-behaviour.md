---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797467793
claimed_at: 2026-12-17T00:37:08Z
---

## Question

Can the menu bar keep one highlight, handle submenu hover and edges, preload state, support type-ahead, and stop disabled rows hovering?

## What is known

- Findings F30-F38 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F37 is unconfirmed live. Menu bar popups stay instant (F75). Design-system group 4 (menus) and the armed state (F33).
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [ ] Findings F30-F38 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Handoff

Branch `t3/menu-bar-behaviour`. Audit rounds used: 0 (no council dispatched yet). Context hit 154k.

Done (all F30-F38 implemented, uncommitted work committed as `wip:`):
- tokens.css: group 4 values (`--lz-menu-row-height` 28px literal, `--lz-menubar-item-height`, `--lz-menu-item-active`, `--lz-opacity-dim`) moved into one commented `:root` block, removed from the 078 block.
- menuModel.ts: `typeAheadIndex`, `placeSubmenu`, sub=-1 (mouse-open) handling, type-ahead in `navReduce`.
- useMenuPointer.ts (new): hover highlight, 150ms submenu grace, leave, popup/submenu fit (fixed-position submenu, flip, max-height).
- MenuBar.tsx: `data-active` single highlight, `data-armed`, preloaded menu state (`loaded`), SVG chevron.
- menu.css / menuBar.css: no bare hover on `.menu.app`, disabled style, tabular kbd, dim transition, armed fill.
- Tests: MenuBar.behaviour.test.tsx (new), menuModel.test.ts additions. Chromium vitest: 646 pass, 1 flaky perf test passed on rerun. tsc clean, biome 7 warnings (specificity). Light/dark screenshots checked by eye, fine.
- deslop done.

Left, in order:
1. Run council audit (two seats: claude haiku + gemini; gpt out of quota). Diff saved at scratchpad 091.diff (regenerate with `git diff wayfinder/alpha-build-master`).
2. Fix problems, up to five rounds total.
3. Full local gates: cargo fmt/clippy/test, `bun test scripts`, `bun run scripts/contrast.ts`, tsc, biome ci, vitest.
4. Decision report `.plan/maps/alpha-build/assets/091-menu-bar-behaviour-report.md`; wf-time close; resolution in ticket (delete this section); commit; push (no force).

Known notes: F37 flip is unit-tested only (View popup sits at x≈86, so a left flip never fits in a browser test; the submenu is clamped inside the window). Context menu (F14/F76) not touched. `bun install --frozen-lockfile` was needed in this worktree. Files to read first: useMenuPointer.ts, MenuBar.tsx, menuBar.css.
