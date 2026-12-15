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

Branch `t3/in-app-menu-bar-auto-mode-1` (from `fcccf15`), base `wayfinder/alpha-build-master`. Tag `wfm-alpha-build-062-1797324015-h1` (next thread: `-h2`). Audit rounds used: 0 of 5 (no council yet). Rust half compiles, `cargo test -p lazuli-desktop -p lazuli-core` passes, bindings regenerated, `bun run tsc` and `biome ci` clean (`bun install --frozen-lockfile` was needed in this worktree).

**Done:**
- Rust: see commit `fcccf15`. `docs/v010-scope.md` updated (empty_trash is `menu:`, in-app wording; test passes).
- Page: `menuModel.ts` (accelerator parse/match), `MenuBar.tsx` (in `TitleBar.tsx` `.tb-menus`, window keydown capture for Alt/F10/mnemonics/arrows, bubble handler runs table shortcuts via `commands.menuInvoke`), `dialogOpen.ts` (Modal registers; menus dim and close), `menuActions.ts` (`MENU_ACTION_OWNER` exhaustive record), `EmptyTrashDialog.tsx`, ProjectWindow `actions: Record<ProjectAction,...>` (new_document/new_folder via `newItemTarget` in `binderModel.ts`, rename via `BinderHandle`, move_to_trash, empty_trash dialog), Binder `handle` prop, `fakeBindings.ts` (`FAKE_MENU`, `menuTable/menuState/menuInvoke/trashEmpty`), styles in `styles.css`, Binder.test updated for the dialog.

**Left, in order:**
1. Run `LAZULI_BROWSER=chromium PLAYWRIGHT_BROWSERS_PATH=<scratchpad>/pw bun run --cwd apps/desktop test:browser` (rm `node_modules/.vite` if it reloads). Fix breakage (TitleBar.test, ProjectWindow tests, focusMode.test).
2. New Vitest: `MenuBar.test.tsx` (roles menubar/menu/menuitem/menuitemradio, aria-expanded, Alt alone, F10, Alt+F, arrows/Home/End/Enter/Esc, submenu Right/Left, dim with dialog, no open in focus mode, Cut/Copy/Paste keep focus, shortcuts call `menuInvoke`); `menuModel.test.ts`; a test reading the `menu: x` ids from `docs/v010-scope.md` against `MENU_ACTION_OWNER` keys; ProjectWindow tests for each project action. Check focus returns to the editor on leaving focus mode (`focusMode.ts` leave, add `controller.focus()` if missing).
3. e2e: `tests/e2e/flows.spec.ts` (~l.47, 123-131) and `binder-mock.ts` (~l.131) still use the native Empty Trash confirm; update flows.json test name. Smoke `tests/smoke/binder.spec.ts` (~l.161-172, 278) and other smoke specs naming the native menu.
4. Docs: `docs/core-architecture.md` (l.11, 196), `docs/release-checklist.md` (intro l.3 and rows 11-15, section l.47), grep other docs for "native menu".
5. Light and dark visual check on a virtual KWin or Chromium.
6. `bun run ci` local gates, council-audit round 1, decision report to `.plan/maps/alpha-build/assets/062-in-app-menu-bar-report.md`, push (no force, `[skip ci]`), PR to `wayfinder/alpha-build-master` if repo uses PRs, timing close, resolution in this ticket (delete this section), report DONE.

Read first: `apps/desktop/src/MenuBar.tsx`, `ProjectWindow.tsx` (actions block ~l.195-260), `TitleBar.tsx`.
