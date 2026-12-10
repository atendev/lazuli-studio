---
type: task
blocked_by: ["012"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T08:30:00Z
---

## Question

Build the native menu bar and the Rust-handled menu items.

## Decisions used

- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Menus, Save added to File.
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): the `menu { action }` event list and the items the Rust side handles (New Project, Open Project, Open Recent, Close Window, Quit, Theme, Zoom, Empty Trash). About is built in ticket 015 together with its screen.
- [Project format](../../alpha-planning/tickets/004-project-format.md): the open-Projects list and prefs live in app data `state.json`.

## Tests

- Menu model as data: a Rust unit test checks every item, its accelerator and the action it emits against the table in `docs/v010-scope.md`, and that menu items that need an open Project are disabled on the start screen.
- Theme and Zoom choices write prefs, emit `prefs_changed` to every window, and survive a restart (a command-level test with a temp app-data folder).
- Empty Trash shows a native confirmation and only then calls the core; Cancel changes nothing. The wording is a placeholder string here; ticket 016 designs the final wording and replaces it.
- Open Recent lists the recent Projects and a missing one shows the open failed result.

## Done when

- [x] The menu bar matches the scope table, with the Edit and View items sending `menu { action }` for the UI to handle.
- [x] New Project and Open Project use native dialogs and then open a window; the New Project name dialog itself is a UI screen built in ticket 015.
- [x] **Done test:** on a virtual display, the app shows the menu bar items in the scope order (read through the AT-SPI tree or the window's menu model), and Theme > Dark flips `prefs.theme` in `state.json`.

## Answer

The native menu bar is built and runs. `menu.rs` holds the bar as a data table and `native_menu.rs` builds the Tauri menu from it. A Rust test parses the accelerator table in `docs/v010-scope.md` and checks every item, shortcut, action and Project-needed state against it. File, Edit, View and Help are in the scope order. The Edit and View items that the UI handles send `menu { action }`. New Project and Open Project use native dialogs (`tauri-plugin-dialog`): Open Project opens a window, and New Project sends `new_project_requested` to the UI, because the name dialog is built in ticket 015. Open Recent lists recents, and a missing Project sends `open_failed`, leaves the open list and stays in recents. Theme and Zoom write prefs, send `prefs_changed` to every window and survive a restart. Empty Trash confirms first (placeholder wording for ticket 016) and Cancel changes nothing. About calls a no-op `WindowHost::show_about` until ticket 015. A new `project_attached` event lets a reused start window load its Project. Move to Trash has no shortcut (Delete belongs to the editor) and Undo and Redo go through `menu` events for CodeMirror.

Done test, on an isolated virtual KWin through the AT-SPI tree: the bar read File, Edit, View, Help with the items in scope order, and clicking Theme > Dark changed `prefs.theme` in `state.json` from `system` to `dark`. `bun run ci` passes (331 tests). Council: single seat (Gemini and GPT out of quota), round 3 APPROVE 9. Report: [013 decision report](../assets/013-native-menu-report.md).

Surface for ticket 015: listen for `menu`, `new_project_requested`, `open_failed`, `project_attached` and `action_failed`, and build About and the New Project name dialog. Ticket 016 replaces the Empty Trash wording.

Timing: wall 18m, active 18m, user 0s, wait 2s, blocked 0s | implement 15m, audit 2m (3 rounds), record 30s | tools 93 (7 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 154k | cost $3.30 sonnet-5-5 + $0.02 haiku-5-5
