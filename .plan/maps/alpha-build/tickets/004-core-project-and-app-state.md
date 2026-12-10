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

- [x] `project` and `app_state` modules exist with the commands the architecture lists for them.
- [x] `lazuli new` works; the CLI JSON output uses `CoreError` tags and per-kind exit codes.
- [x] **Done test:** `lazuli new /tmp/x "My Novel"` followed by opening it twice in one process returns the second time `AlreadyOpen` (an Ok result, not an error), and the folder matches the layout in `docs/project-format.md` byte for byte for the blank template.

## Answer

Built `project` and `app_state` in `lazuli-core`, and `lazuli new` and `lazuli tree` in `lazuli-cli`. Full report: [decision report](../assets/004-core-project-and-app-state-report.md).

- `Registry` holds canonical paths (RAII); `create` registers the new Project; a second open of the same path, including through a symlink, returns `OpenOutcome::AlreadyOpen` as an Ok result.
- Blank template matches `docs/project-format.md`: `project.json` written last, empty `.lazuli/notes/` not created, `.lazuli/.gitignore` lists `index.json`.
- Open order: `NotFound`/`NotAProject`, registry slot, `Damaged`/`FormatTooNew` (nothing written), upgrade with `.lazuli/backup-v<old>/` and rollback on failure. `open_with` is the upgrade seam, since format 1 has no real upgrade yet.
- `app_state`: one `state.json` with recents (10, newest first), prefs (theme, zoom clamped), per-Project restore state keyed by canonical path, unknown keys kept. A damaged file gives defaults; an unreadable one makes every save fail with `Io` so it is never overwritten.
- CLI: `--json` errors on stderr as `{"kind": ...}`, per-kind exit codes; usage errors now exit 1.
- Audit: council round 2 APPROVE (claude 8, gpt 10, gemini skipped, quota).
- Local CI passed, 98 tests.

Done when: all three boxes hold, including the done test.

Timing: wall 11m, active 11m, user 0s, wait 0s, blocked 0s | setup 37s, implement 6m, audit 2m (2 rounds), ci 1m | tools 54 (7 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 174k | cost $2.46 sonnet-5-5 + $0.02 haiku-5-5
