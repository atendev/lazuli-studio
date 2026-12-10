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

- [ ] The watcher worker reloads `project.json` on an outside change, keeps unknown keys, and emits one event.
- [ ] **Done test:** a CLI scenario edits `project.json` with a plain file write while `lazuli watch` runs and the report names the change.

## Notes

Surfaced by ticket 010. Windows and macOS CI has not run 010's `relative()` path code with `\\?\` prefixes, so check that on the first `main` run.
