---
type: task
blocked_by: ["004", "005", "006"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T05:50:00Z
---

## Question

Wire the core into the desktop shell for Projects and the binder: typed commands, the per-Project state and lock, window registry, single instance and launch reopen.

## Decisions used

- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Parts, Commands (App and Binder groups), Events (`binder_changed`, `prefs_changed`), Several windows, processes and machines.
- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Windows, Launch.
- [Tauri platform research](../../alpha-planning/tickets/006-tauri-platform-research.md): pinned tauri-specta, commands on the async runtime.

## Tests

- Rust integration tests drive the command functions with a recording `EventSink` (no window needed).
- A generated `bindings.ts` is checked in CI: regenerating it must leave `git diff` empty.
- Registry: opening a Project twice returns the first window; a second launch with a path (`tauri-plugin-single-instance`) opens or focuses; closing the last window quits.
- Launch reopen: with a `state.json` listing three Projects where one is gone, two windows open and the failure is reported as an `open failed` result for the UI to show; with none reopening, the start screen window shows.

## Done when

- [ ] Commands for `project_*`, `recent_projects`, `prefs_get/set`, `restore_state_set` and every binder command, each returning `Result<T, CoreError>`.
- [ ] Each open Project is one value behind a mutex in app state; `binder_changed` and `prefs_changed` go to windows.
- [ ] **Done test:** with the built app on a virtual display, `lazuli new` makes a Project, the app launched with its path opens one window titled with the Project name, and a second launch with the same path opens no new window (checked with `xdotool` inside the virtual session, never on the user's screen).

## Handoff

Branch `t3/ipc-project-and-windows`, last commit `wip: shell commands and window registry` (see `git log -1`). Audit round: 0 (no council run yet). Tag `wfm-alpha-build-012-1796871024`.

Done (all in `apps/desktop/src-tauri`):
- `src/dto.rs` mirrors core types for specta (core stays Tauri free; `extra` keys dropped). `src/shell.rs` holds all logic behind `WindowHost` and `Outbox` traits: launch reopen, `second_launch`, window registry (`main` = start window, `project-N` labels), place/reuse, close/quit, prefs, restore state, binder commands. `src/host.rs` is the Tauri side with typed events `BinderChanged`, `PrefsChanged`. `src/commands.rs` has the typed commands. `lib.rs` wires single-instance, window events, `LAZULI_DATA_DIR` override. `tauri.conf.json` has no config windows; capability covers `main` and `project-*`.
- `tests/shell.rs`: 21 tests pass. `bindings.ts` regenerated with `disable_serde_phases`. `scripts/ci.ts` has a new "bindings.ts is current" gate after nextest.
- Extra commands beyond the ticket: `window_project`, `launch_report`. `project_open/create` return `OpenResultDto` (Opened / OpenedInNewWindow / AlreadyOpen).

Left, in order:
1. Fix clippy `large_enum_variant` on `Placed::Here` in `shell.rs` (box the view), and one more clippy error above it in `/tmp/claude-1000/ci012.log` (rerun `cargo clippy --workspace --all-targets -- -D warnings`).
2. Run `LAZULI_BROWSER=chromium bun run ci` to green; commit regenerated `bindings.ts`.
3. Done test: build the app, run on an isolated virtual KWin (`dbus-run-session`, own `XDG_*`, `LAZULI_DATA_DIR` temp dir): `lazuli new` makes a Project, launch app with its path, check one window titled with the name (xdotool in the virtual session), launch again with same path, no new window.
4. Council audit (rounds 1 to 5), decision report at `.plan/maps/alpha-build/assets/012-ipc-project-and-windows-report.md` (no unslop), Timing close, resolution in ticket, delete this section, commit, push.

Files to read first: `apps/desktop/src-tauri/src/shell.rs`, `tests/shell.rs`, `src/lib.rs`.

Decisions to put in the report: DTO mirror in the shell instead of specta in core (avoids conflicts with tickets 008 and 009); closing a window forgets it, quit and last-window close keep the open list; failed launch opens are dropped from the open list and returned once by `launch_report`; window size saved on close; `disable_serde_phases`.

Surfaced candidates: show an open-failed message for a failed second launch (needs UI, after 015); UI must call `window_project` and `launch_report` on load.
