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

## Handoff

Branch `t3/core-project-app-state`. Work is built and approved; only the record steps are left. Last audit round: 2 of 5. Council APPROVE: claude 8, gpt 10, gemini skipped (weekly quota used up). No open problems. Minor declines: backup folder not git-ignored (format decision), layout match rests on hard-coded expectations, damaged state.json replaced on next save not at load.

Done: `project.rs` and `app_state.rs` in `lazuli-core`; `lazuli new` and `lazuli tree` in `lazuli-cli`; tests in `crates/lazuli-core/tests/{project,app_state}.rs` and `crates/lazuli-cli/tests/project.rs`; `docs/project-format.md` App state gained `recentProjects` and `prefs`; decision report written at `.plan/maps/alpha-build/assets/004-core-project-and-app-state-report.md`. `LAZULI_BROWSER=chromium bun run ci` passed before the round 2 fixes; after them fmt, clippy -D warnings and 98 nextest tests passed.

Left, in order:
1. Re-run `LAZULI_BROWSER=chromium bun run ci` once (copy `.tools/bin/cargo-nextest` from `/home/aten/Documents/Github/lazuli-studio/.tools/bin/` if missing, run `bun install`).
2. Run the Timing close: `python3 -I ~/.claude/skills/wayfinder-runner/wf-time.py close --slug alpha-build --ticket 004 --name 'core project and app state' --ticket-file .plan/maps/alpha-build/tickets/004-core-project-and-app-state.md`.
3. Add `## Answer` to the ticket (what was built, decisions 1 to 9 of the report in short, Done-when all hold), delete this `## Handoff` section, leave `map.md` alone.
4. Commit, push the branch without forcing, return DONE. Decision line for the master: `- [Core project and app state](./tickets/004-core-project-and-app-state.md) — project (create/open/close/format check/upgrade with backup and rollback, registry by canonical path, AlreadyOpen as an Ok result) and app_state are in lazuli-core; \`lazuli new\` and \`lazuli tree\` exist; usage errors now exit 1.` Surfaced tickets: none.

Read first: the report above, `crates/lazuli-core/src/project.rs`, `crates/lazuli-core/src/app_state.rs`.
