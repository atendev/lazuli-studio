---
type: task
blocked_by: ["061"]
assets: []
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

Last child thread: thread:delegated-task:command%3Amcp%3Ae8b66b01-a227-42fe-b253-a1516e00e88d%3Adelegate-task%3A9987bd34-42db-44cb-a11a-14c1e3e44d1c | branch t3/in-app-menu-bar-auto-mode-5 | needs a split: 4 handoffs; build done and gates green at 4c6fea9, council round 2, report, PR and close remain
