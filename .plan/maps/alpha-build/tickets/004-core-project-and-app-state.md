---
type: task
blocked_by: ["003"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T04:05:00Z
---

## Question

Build `project` (create, open, close, format check and upgrade) and `app_state` (`state.json`, recent Projects, prefs, restore state), plus the first `lazuli` CLI commands.

## Decisions used

- [Project format](../../alpha-planning/tickets/004-project-format.md): `project.json`, Versions, App state, the blank template (Manuscript, Research, Trash; empty label and status lists, which the format allows and v0.1.0 has no UI for).
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Format versions, Several windows (registry by canonical path), `project_*`, `recent_projects`, `prefs_*`, `restore_state_set`, CLI `new`.
- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Launch, Restore on reopen.

## Tests

- Test-first on temp folders. `project_create` makes exactly the folders and files in the format's layout, with `.lazuli/.gitignore` listing `index.json`.
- `project_open` refuses a folder with no `project.json` (`NotAProject`), a damaged `project.json` (`Damaged`) and a newer `format` (`FormatTooNew`, nothing written). An older fixture format upgrades after a backup copy, and a forced failure rolls back from the backup.
- The registry rejects a second open of the same canonical path, including through a symlink.
- `app_state`: round-trip of prefs, recents and restore state; a damaged `state.json` is replaced by defaults without crashing; per-Project restore state is keyed by canonical path.
- assert_cmd: `lazuli new <dir> <name> --json` prints the Project and each error kind exits with its own code.

## Done when

- [ ] `project` and `app_state` modules exist with the commands the architecture lists for them.
- [ ] `lazuli new` works; the CLI JSON output uses `CoreError` tags and per-kind exit codes.
- [ ] **Done test:** `lazuli new /tmp/x "My Novel"` followed by opening it twice in one process returns the second time `AlreadyOpen` (an Ok result, not an error), and the folder matches the layout in `docs/project-format.md` byte for byte for the blank template.
