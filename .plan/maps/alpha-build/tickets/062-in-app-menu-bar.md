---
type: task
blocked_by: ["061"]
assets: []
claimed_by: wfm-alpha-build-master-1797324015
claimed_at: 2026-12-15T08:40:40Z
---

## Question

Replace the native menu bar with the in-app menus that [Custom window chrome design](060-custom-window-chrome-design.md) picked: File, Edit, View and Help on the left of the title bar. Linux, and Windows later. macOS keeps the native menu bar.

## Build from

- Behaviour: "Menus" in `docs/v010-scope.md`, with the keyboard rules under the table. Look: "Menu and context menu" and "Title bar" in `design-system/components.md`. Boards: option A and the shared boards in `../assets/060-screens-mock.html`. Reasons: `docs/adr/0004-own-window-chrome.md`.
- Test results: `../assets/060-window-chrome-notes.md`. With no native menu, Alt, Alt+F and F10 reach the page.

## Scope

- Keep one menu table in `menu.rs`. The page's menu and the macOS native menu are both built from it.
- The `rust:` items (theme, zoom, Empty Trash, open, quit and the rest) need a command the page can call.
- Every shortcut works in the Project and start windows, and in focus mode.
- Cut, Copy and Paste act on the editor or field that had focus before the menu opened.
- Empty Trash asks in the in-app `Modal` instead of a native dialog, from the menu and from the Binder's context menu. It names the Project and the number of items, and focus starts on Cancel.
- With a dialog open the menus are dimmed and don't open.
- In focus mode the menus are hidden with the bar, and Alt and F10 do nothing. On leaving, focus goes back to the editor.

## What is known

- The menu is a data table in `apps/desktop/src-tauri/src/menu.rs`, built by `native_menu.rs`, with a test against the table in `docs/v010-scope.md`.
- The native menu supplies the accelerators today. Removing it means every shortcut in that table needs another handler, including in the start window.
- Cut, Copy and Paste are native menu items. They need their own implementation.
- Items marked "project" are disabled on the start screen, and Open Recent is filled at run time.
- Focus mode (ticket 025) hides the native menu. Now it hides the whole bar, and Alt and F10 do nothing there.
- `shell.rs` asks for the Empty Trash confirmation in two places, both through `Host::confirm`. Nothing else uses it.
- `docs/core-architecture.md` describes the native menu and its handlers.
- Rows 11 to 15 of `docs/release-checklist.md` and several built-app specs describe the native menu.

Skills: `blast-radius`, `tdd`.

## Done when

- [ ] Every item in the menu table works from the in-app menu and from its shortcut, with a test that fails if one is missing.
- [ ] The menus work from the keyboard as `docs/v010-scope.md` says, with the ARIA roles it names, and focus mode still hides them and returns focus to the editor on Esc.
- [ ] Empty Trash uses the in-app dialog from both places, and Cancel and Escape change nothing.
- [ ] macOS still builds the native menu from the same table.
- [ ] The "Handled by" column in `docs/v010-scope.md`, `docs/core-architecture.md`, `docs/release-checklist.md` and the built-app specs match the new menus, and CI passes.

## Handoff

Branch `t3/in-app-menu-bar-auto-mode-3` (from `cd601e5`), base `wayfinder/alpha-build-master`. Tag `wfm-alpha-build-062-1797324015-h3` (next thread; h2 is used). Audit rounds used: 0 of 5 (no council yet). `bun install --frozen-lockfile` is needed in a fresh worktree.

**Done since the last handoff:**
- Full Vitest browser run: all green (this thread added `MenuBar.test.tsx` (24 tests), `menuModel.test.ts` (docs table vs `MENU_ACTION_OWNER` vs `FAKE_MENU`), menu-action tests in `Binder.test.tsx`, a focus-returns-to-editor test in `focusMode.test.tsx`).
- `focusMode.ts` takes `onLeft`; `ProjectWindow` passes `controller.focus()` so leaving focus mode refocuses the editor.
- `MenuBar.tsx` ignores a non-array `menu_table` and an empty `menu_state` (the e2e mock returns undefined).
- Playwright e2e: 52 pass (Empty Trash test now uses the in-app dialog; `trash_empty_ask` renamed `trash_empty` in `binder-mock.ts`, `flows.json` name updated).
- Docs: `core-architecture.md`, `release-checklist.md` (intro, section title, rows 14 and 15) updated. Smoke spec comments updated (`binder`, `focus`, `startwindowPage`); wdio smoke was NOT run.

**Left, in order:**
1. Light and dark visual check of the menu bar and an open menu (virtual KWin or Chromium screenshot at 900x600; Read the PNG). Fix styling in `styles.css` if wrong.
2. Run `bun run ci` (or its parts: cargo fmt/clippy/test, biome ci, tsc, vitest, e2e). Fix failures.
3. Council-audit round 1 on the ticket's `## Done when`, map Notes and diff against `wayfinder/alpha-build-master`. Fix problems, up to 5 rounds.
4. Decision report to `.plan/maps/alpha-build/assets/062-in-app-menu-bar-report.md` (no unslop). Commit with `[skip ci]`, no Co-Authored-By.
5. Push (no force), PR to `wayfinder/alpha-build-master` if the repo uses PRs, link it. Run the timing close, write the resolution and Decisions line in this ticket (delete this section), commit, return DONE.

Read first: `apps/desktop/src/MenuBar.tsx`, `MenuBar.test.tsx`, `ProjectWindow.tsx` (actions ~l.229-250).
