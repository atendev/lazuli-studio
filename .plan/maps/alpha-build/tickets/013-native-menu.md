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

## Handoff

Branch `t3/alpha-build-013-native-menu`, SHA = HEAD (commit `menu: native menu bar with Rust-handled items`, then this handoff commit). Tag `wfm-alpha-build-013-1796871024`. Council rounds so far: 0.

**Done (committed):** `src/menu.rs` (menu table as data, `MenuState`, recents), `src/native_menu.rs` (builds Tauri menu, `MenuHandles::apply`), `shell.rs` (focused window, `menu_state`, `sync_menu`, `menu_invoke`, `ShellEvent`, new `WindowHost` methods `pick_folder`/`confirm`/`refresh_menu`/`show_about`), `host.rs` (dialogs via `tauri-plugin-dialog`, events `MenuChosen`, `NewProjectRequested`, `OpenFailed`, `ProjectAttached`, `ActionFailed`), `lib.rs` wiring, regenerated `bindings.ts`, accelerator table in `docs/v010-scope.md`, event note in `docs/core-architecture.md`, `tests/menu.rs` (19 tests; the table test parses the scope doc). `cargo nextest run -p lazuli-desktop`: 43 pass.

**Left, in order:**
1. Done test on a virtual KWin. Scripts are in the scratchpad `vd/` (`task.sh`, `atspi_dump.py`; scratchpad path `/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-9da2f897-31edb046825cb2d3/96fcb116-64fa-4a6e-ab58-267856b35a53/scratchpad/vd`; recreate if gone). App runs with `GDK_BACKEND=x11`, `LAZULI_DATA_DIR`, a Project path arg (`target/debug/lazuli new <dir> Book`). The AT-SPI registry failed to activate on the private bus ("org.a11y.atspi.Registry: unit failed"). Try `/usr/lib/at-spi-bus-launcher --launch-immediately &` and `/usr/lib/at-spi2-registryd &` inside task.sh before the app. If AT-SPI cannot work, read the menu from the window's menu model instead (e.g. a debug-only env hook that dumps the built menu's item labels, or a test using `native_menu::build`) and invoke `theme_dark` through the real menu event path; then show `state.json` has `prefs.theme == "dark"`. Always check `pgrep -a kwin` afterwards and kill only your own `--socket wl-agent` KWin by PID.
2. `LAZULI_BROWSER=chromium bun run ci` (copy-check `cargo fmt`, clippy, bindings gate); fix anything.
3. Council audit (`council-audit` skill, up to 5 rounds) on the ticket Done-when list, map Notes and the diff.
4. Decision report to `.plan/maps/alpha-build/assets/013-native-menu-report.md` (no unslop), commit.
5. Timing close (`wf-time.py close ... --ticket 013`), write `## Answer`, delete this Handoff section, commit, push the branch without force. No PR, no CI run, do not touch map.md.

**Decisions to record in the report:** accelerators chosen (Move to Trash has none because Delete belongs to the editor; Undo/Redo go through `menu` events so CodeMirror handles them); New Project = native folder picker then `new_project_requested` to the UI (name dialog is ticket 015); a failed menu open drops the path from the open list but keeps it in recents; Empty Trash wording is a placeholder; About calls `WindowHost::show_about` (default no-op) until ticket 015; `ProjectAttached` event added so a reused start window loads its Project (also fixes the second-launch path). Surface: ticket 015 must listen for `menu`, `new_project_requested`, `open_failed`, `project_attached`, `action_failed` and build About.
