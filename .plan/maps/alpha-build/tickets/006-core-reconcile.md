---
type: task
blocked_by: ["005"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T05:00:00Z
---

## Question

Build `reconcile`: the nine steps for outside changes to the Project, run on open and by the watcher later.

## Decisions used

- [Project format](../../alpha-planning/tickets/004-project-format.md): Outside changes (nine steps), `missing` list, hash cache.
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): `reconcile` row, Concurrency (events from Lazuli's own renames are no-ops in step 1), Names and case.
- [Obsidian behaviour check](../../alpha-planning/tickets/011-obsidian-behaviour-check.md): `.lazuli/` is invisible to Obsidian.

## Tests

- Test-first. One integration test per step: same path keeps its id; a returning file takes its id back; a rename while closed is found by hash; a Folder rename while closed; new entries get ids and append in name order; a vanished Item joins `missing`; step 9 covers the last rule in the format.
- A missing or damaged `index.json` is rebuilt without losing ids that steps 1 to 3 can keep.
- proptest: reconcile is idempotent (a second run reports no change), and no run touches anything under `.lazuli/` except `binder.json` and `index.json`.
- Fixture: a Project that Obsidian has renamed files in (from `fixtures/`, built from the Obsidian behaviour check) reconciles to the expected tree.

## Done when

- [ ] `reconcile` runs on `project_open` and returns a change report, and `lazuli reconcile <project>` prints it.
- [ ] **Done test:** a CLI scenario renames a file and edits another with a plain `mv` and `sed` while Lazuli is closed, then `lazuli tree` shows the renamed Item with its old id and the report names both changes.
