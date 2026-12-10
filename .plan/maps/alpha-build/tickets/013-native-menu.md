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

- [ ] The menu bar matches the scope table, with the Edit and View items sending `menu { action }` for the UI to handle.
- [ ] New Project and Open Project use native dialogs and then open a window; the New Project name dialog itself is a UI screen built in ticket 015.
- [ ] **Done test:** on a virtual display, the app shows the menu bar items in the scope order (read through the AT-SPI tree or the window's menu model), and Theme > Dark flips `prefs.theme` in `state.json`.
