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

Branch `t3/in-app-menu-bar-auto-mode`, base `wayfinder/alpha-build-master` (5687820). Tag `wfm-alpha-build-062-1797324015`. Audit rounds used: 0 (no council yet). Rust half is written but NOT compiled or tested.

**Done (Rust, uncommitted until this wip commit):**
- core `MenuAction::EmptyTrash` + `MenuActionDto::EmptyTrash`; `empty_trash` item is now `Ui(EmptyTrash)`; `Handler::EmptyTrash`, `Host::confirm`, `trash_empty_ask`, `EMPTY_TRASH_*` removed.
- `dto.rs`: `MenuItemDto`, `MenuRowDto`, `MenuDto`, `MenuStateDto`; `menu::table()`; `From<&MenuState>`.
- `shell.rs`: `menu_invoke_in(window,id)`, `menu_state_for(window)`, `WindowHost::edit(label, Native)` (default no-op); Native items call it.
- `commands.rs`: `menu_table`, `menu_state`, `menu_invoke` (spawn_blocking); `trash_empty_ask` gone; `focus_mode_set` no longer hides a native menu.
- `host.rs`: `edit_page` (Linux: webkit2gtk `execute_editing_command` Cut/Copy/Paste), `hide_menu_strip` removed. `lib.rs`: native menu only when `!OWN_CHROME`; commands registered. `window_chrome::Kind::menu_strip` removed.
- Rust tests updated in `tests/menu.rs`, `shell.rs`, `document.rs`, core `tests/events.rs`.

**Left, in order:**
1. `cargo check`/`cargo nextest` (fix compile errors, e.g. the `Arc::clone(&shell)` on `State`, unused imports, `muda` test on accelerators). Regenerate `apps/desktop/src/bindings.ts` (run the lib's `the_bindings_builder_exports` test).
2. Page: `menuModel.ts` (accelerator parse and match), `MenuBar.tsx` inside `TitleBar.tsx` `.tb-menus` (only when `controls==="all"` and not mac): roles `menubar`/`menu`/`menuitem`/`menuitemradio`, `aria-expanded`; Alt-alone and F10 focus first menu, Alt+F/E/V/H open, arrows/Home/End/Enter/Esc per `docs/v010-scope.md`; underline mnemonics only after Alt; fetch `commands.menuTable()` once and `menuState()` on each open; items call `commands.menuInvoke(id)`; keep focus (mousedown preventDefault, remember `document.activeElement`, restore before running, so Cut/Copy/Paste hit the prior field). Window keydown handler runs accelerators (skip if `defaultPrevented`, skip native items, skip undo/redo in plain input/textarea, with a dialog open only run items with `needsProject` false). Dialog-open store registered by `Modal.tsx` dims menus (45%) and blocks opening. In focus mode (`[data-focus="on"]`) Alt/F10 do nothing; on leaving focus mode focus returns to the editor (check `useFocusMode.leave`).
3. Exhaustive `Record<MenuActionDto, ...>` handler map (in ProjectWindow, hide_binder from App) so a missing action fails typecheck, plus a Vitest that fails if a table item has no handler; add `empty_trash` action.
4. `EmptyTrashDialog` in `Modal`: names the Project and item count, focus on Cancel, Escape/Cancel change nothing, Confirm calls `commands.trashEmpty()`. Binder `api.emptyTrash` and the Binder Trash context menu open it. Update `fakeBindings.ts` (drop `trashEmptyAsk`, add menu commands), `tests/e2e/flows.spec.ts` (~l.47,131) and `binder-mock.ts` (~l.131), smoke `binder.spec.ts` (~l.172, now click the dialog).
5. Styles in `styles.css` per `design-system/components.md` "Menu and context menu" and "Title bar"; light and dark check on a virtual KWin or Chromium (Playwright with LAZULI_BROWSER=chromium).
6. Docs: `docs/v010-scope.md` "Handled by" column (empty_trash becomes `menu: empty_trash`; intro says in-app), `docs/core-architecture.md`, `docs/release-checklist.md` rows 11 to 15, built-app specs naming the native menu (grep "menu" in `apps/desktop/tests/smoke`).
7. `bun run ci` gates that run locally, then council-audit (round 1), decision report to `.plan/maps/alpha-build/assets/062-in-app-menu-bar-report.md`, push (no force, `[skip ci]`), PR optional per the master brief, timing close, resolution in this ticket (delete this section).

Read first: `apps/desktop/src-tauri/src/menu.rs`, `shell.rs` (menu_invoke_in), `apps/desktop/src/TitleBar.tsx`, `Modal.tsx`, `ProjectWindow.tsx` (menuChosen handler ~l.193), `Binder.tsx` (~l.214).
