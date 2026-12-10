---
type: task
blocked_by: ["010"]
assets: []
claimed_by: wfm-alpha-build-master-1796896611
claimed_at: 2026-12-10T09:58:00Z
---

## Question

Handle outside changes to `project.json` while a Project is open.

## Decisions used

- [Core watcher](./010-core-watcher.md): the watcher reloads `binder.json` when its content differs from memory and says nothing about `project.json`.
- [Project format](../../alpha-planning/tickets/004-project-format.md): `project.json`, Versions.

## Tests

- Test-first on temp folders. An outside edit to labels, statuses or unknown keys in `project.json` is reloaded and reported once; a newer `format` or a damaged file leaves the open Project untouched and raises a typed error event; Lazuli's own writes are not reported.

## Done when

- [x] The watcher worker reloads `project.json` on an outside change, keeps unknown keys, and emits one event.
- [x] **Done test:** a CLI scenario edits `project.json` with a plain file write while `lazuli watch` runs and the report names the change.

## Notes

Surfaced by ticket 010. Windows and macOS CI has not run 010's `relative()` path code with `\\?\` prefixes, so check that on the first `main` run.

## Answer

The watcher reloads `project.json` on an outside change and reports it once.

- `Project::project_outside_reload` reads the file, compares the parsed data with memory, and replaces memory (unknown keys included) only when it differs. Equal data (a reformat, a touch, Lazuli's own write) is no change. A newer `format` is `FormatTooNew`; a lower one, a damaged file or a bad list is `Damaged`. Memory stays as it was in both cases, and the same bad bytes are reported once (hash kept until a good file is read). A missing file keeps memory, as `binder.json` does.
- Two new core events: `project_changed { labels, statuses }` and `project_file_invalid { error }`. The worker sends them before `binder_changed`. `lazuli watch` prints both as JSON lines with no CLI change.
- Tests: five new watcher tests and one upgrade-at-open test in `lazuli-core/tests/watch.rs`, four unit tests in `project.rs`, two in `lazuli-cli/tests/watch.rs` (a plain `fs::write` edit names the new labels and statuses once and leaves the file as written; damaged and newer files print typed errors). The Tauri shell drops the new events (`_` arm) until a shell ticket wires them.
- Docs: `docs/core-architecture.md` has the reaction and the two event rows.

Report: [033-core-project-json-outside-changes-report.md](../assets/033-core-project-json-outside-changes-report.md).

Timing: wall 16m, active 16m, user 0s, wait 0s, blocked 0s | setup 15m, audit 1m (1 round) | tools 37 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 134k | cost $1.39 sonnet-5-5 + $0.01 haiku-5-5
