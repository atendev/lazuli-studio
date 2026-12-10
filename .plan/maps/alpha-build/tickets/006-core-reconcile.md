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

## Answer

`reconcile` is in `lazuli-core` with all nine steps: `Project::reconcile()`, `reconcile_with(&[RenameHint])` for step 2 (the watcher), and `open_report()`, which `project_open` fills on every open. The report (`ReconcileReport`: added, renamed, returned, recreated, missing, edited, binder_changed) comes back from `lazuli reconcile <project>` as text or `--json`. The Done test is an assert_cmd scenario that runs a real `mv` and `sed -i` on a closed Project, then checks that the report names both and `tree` shows the renamed Item with its old id. There are 30 integration tests (one per step, a damaged `index.json`, the `fixtures/obsidian-renamed/` Project), and a proptest checks that a second run reports nothing, `binder.json` and `index.json` bytes stay equal, and everything else under `.lazuli/` is untouched.

Decisions: a missing Item has no kind, so step 3 matches by path alone and step 5 infers a Folder from another missing Item's parent; a Folder "had text" when `index.json` holds a hash under its id; reconcile refreshes the hash of edited files and reports them in `edited`, so a second run is empty; unknown binder keys ride into `missing` and back on return; Biome skips `fixtures/`. 170 workspace tests pass; fmt, clippy and the local `bun run ci` are clean. Report: [006 report](../assets/006-core-reconcile-report.md).

Timing: wall 14m, active 14m, user 0s, wait 0s, blocked 0s | implement 11m, audit 1m (2 rounds) | tools 66 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 155k | cost $2.83 sonnet-5-5 + $0.01 haiku-5-5
