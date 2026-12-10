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
