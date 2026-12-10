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

## Handoff

Branch `t3/alpha-build-core-reconcile`. Audit round: 0 (no council run yet). Context limit hit at about 153k, so this is a clean split.

**Done (wip commit):**
- `crates/lazuli-core/src/reconcile.rs`: all nine steps. `Project::reconcile()`, `reconcile_with(&[RenameHint])` (step 2), `open_report()`. Report type `ReconcileReport` (added, renamed, returned, recreated, missing, edited, binder_changed) plus `Change`, `Renamed`.
- Wired: `pub mod reconcile` in `lib.rs`; `Project.report` field and the call in `Registry::open_with` (`project.rs`); `all_ids`, `write_binder`, `write_index` made `pub(crate)` in `binder.rs`.
- `crates/lazuli-core/tests/reconcile.rs`: 29 integration tests. Fixture `fixtures/obsidian-renamed/` (hand-written, README line added).
- Result so far: 128 of 131 tests pass at first run. 18 not run because nextest stopped on the first failures. Use `--no-fail-fast`.

**Left, in order:**
1. Fix 3 failing tests. Cause is the test helper, not the code. `add_doc` writes text after `item_create`, so `index.json` holds the hash of empty text. A later rename then looks edited and misses step 4. Fix: add a `settle()` helper that opens and closes the Project once (reconcile refreshes the hash and reports an edit), and call it after `project.close()` in the failing tests: `a_folder_renamed_while_closed...`, `a_move_to_another_folder...`, `a_move_to_another_section...`. Re-check the 18 unrun tests with `cargo nextest run -p lazuli-core --no-fail-fast`.
2. Remove dead fields `parent` and `section` on `DiskEntry` (clippy `-D warnings`).
3. proptest `crates/lazuli-core/tests/reconcile_prop.rs`: random outside ops on a closed Project (create, delete, rename, edit, mkdir), then reconcile twice. Second report must be empty and `binder.json` bytes equal. Everything under `.lazuli/` except `binder.json` and `index.json` must be byte-identical (plant a `notes/<id>.md` and a snapshot).
4. CLI: `lazuli reconcile <project>` in `crates/lazuli-cli/src/main.rs` printing `project.open_report()` (text and `--json`). assert_cmd test in `crates/lazuli-cli/tests/reconcile.rs`, the Done test: `mv` a file, `sed -i` another, then `tree --json` shows the old id at the new name and the report names both.
5. `LAZULI_BROWSER=chromium bun run ci` (or at least cargo fmt, clippy, nextest). Format with `cargo fmt`.
6. Council audit (read `~/.claude/skills/council-audit/SKILL.md`), up to five rounds. Then the report `.plan/maps/alpha-build/assets/006-core-reconcile-report.md` (no unslop), wf-time close, resolution (`## Answer`, delete this Handoff section), commit, push the branch without force, return DONE.

**Decisions to put in the report:** missing Items have no kind field, so step 3 matches by path alone and step 5 guesses Folder from another missing item's parent; a Folder "had text" when `index.json` holds a hash under its id; reconcile refreshes the index hash of edited files and reports them in `edited`, so a second run is empty; the Folder text file is skipped unless a binder node holds that path; ties in end-appended entries sort by case-folded name.

**Read first:** `reconcile.rs`, `tests/reconcile.rs`, `docs/project-format.md` lines 155 to 175.
