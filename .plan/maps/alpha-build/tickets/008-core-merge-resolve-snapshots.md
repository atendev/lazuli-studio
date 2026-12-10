---
type: task
blocked_by: ["007"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T05:50:00Z
---

## Question

Build `merge`, `snapshots`, `document_resolve`, `snapshot_write` and `document_recreate`, and finish the save's merge and conflict steps.

## Decisions used

- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): What a save does (steps 4 and 5), Outside changes (Conflict, Deleted, Recreate), Snapshots made by the core, `merge` and `snapshots` rows, CLI `merge`, `snapshot`.
- [Obsidian behaviour check](../../alpha-planning/tickets/011-obsidian-behaviour-check.md): an Obsidian Properties edit rewrites the whole frontmatter, so the frontmatter is one merge hunk.

## Tests

- Test-first. Three-way line merge table: edits in different places merge; same-line edits conflict; a frontmatter change by Obsidian never overlaps a body edit; identical edits on both sides merge once.
- proptest: merge(base, a, base) returns a and merge(base, base, b) returns b; merging never loses a line that only one side changed.
- Snapshots: file names with the UTC time and ` 2` suffixes, `snapshots.json` entries, the 20-newest retention that never deletes a file Lazuli did not write, and the `rescue/` fallback when the Project is read-only (the test makes the folder read-only).
- CLI: `lazuli snapshot <project> <item> <reason>` writes stdin as a snapshot with that reason (assert_cmd checks the file, the `snapshots.json` entry and the exit code for an unknown item); the hidden `merge <base> <mine> <theirs>` runs the three-way merge on three files.
- `document_resolve` writes nothing and returns `Conflict` when the disk hash changed since the dialog's last one. The losing side is saved as a snapshot with reason `outside-conflict`.
- `document_recreate` writes the base text at the old path and a following reconcile gives the Item its id and place back.

## Done when

- [ ] `merge`, `snapshots`, `document_resolve`, `snapshot_write` and `document_recreate` exist; `Merged` and `Conflict` results replace the ticket 007 stub.
- [ ] **Done test:** a CLI scenario saves from a stale base after an outside edit in another part of the file and prints Merged with both edits, then repeats with an overlapping edit and prints Conflict and leaves the disk file untouched.

## Handoff

Branch `t3/core-merge-resolve-snapshots`, SHA c10e3f8 (last commit before this note). Audit rounds used: 0 (no council yet). Tag `wfm-alpha-build-008-1796871024`. nextest is in `.tools/bin` (copy from the main checkout if missing; `export PATH=$PWD/.tools/bin:$PATH`).

Done (all core tests pass, 217 + new):
- `merge.rs` (`merge3` → `Merge::Clean|Conflict`, uses crate `similar`; frontmatter head is one hunk; an unterminated line followed by more text is a Conflict) with `tests/merge.rs` (table + proptests).
- `snapshots.rs` (`SnapshotReason`, `write`/`write_at`, `list`, `Stored::{Project,Rescue}`, retention KEEP=20, rescue fallback) with `tests/snapshot_files.rs`.
- `document.rs`: `OpenDocument.text` holds the base text; save merges (Merged/Conflict); `document_resolve` (`ResolveChoice`, `ResolveOutcome` incl. an added `Missing`), `snapshot_write`, `snapshot_base`, `document_recreate`, `set_rescue_dir` (new `Project.rescue_dir` field), `document_open_with_base(id, base_text) -> hash` (for the CLI). `tests/document_merge.rs` covers them.

Left, in order:
1. CLI (`crates/lazuli-cli/src/main.rs` + tests, assert_cmd): `snapshot <project> <item> <reason>` (stdin → snapshot; unknown item exits 7; reason parsed with `SnapshotReason::from_str`; hidden `--rescue-dir`, call `project.set_rescue_dir`); hidden `merge <base> <mine> <theirs>` (clean → merged text on stdout, exit 0; conflict → exit 10, `--json` prints `{"result":"merged"|"conflict"}`); `save --base-file <file>` (call `document_open_with_base` instead of `document_open` then pass its hash) so a CLI save can use a stale base. Done test: cat → outside edit elsewhere → `save --base-file` prints Merged with both edits and file has both; repeat with an overlapping edit → Conflict, disk untouched. Update `outcome_text` if needed.
2. Run `cargo fmt`, `bun install`, `LAZULI_BROWSER=chromium bun run ci` (tail the output).
3. Council audit (round 1), against the Done-when list and Tests list; fix to APPROVE (max 5 rounds).
4. Report `.plan/maps/alpha-build/assets/008-core-merge-resolve-snapshots-report.md` (no unslop); run the wf-time close; delete this section; record the resolution in this ticket; commit; push the branch (no force, no PR); return DONE with the Decisions line.

Decisions to note in the report: adjacent-line edits merge; `similar` crate chosen over hand-rolled diff; `ResolveOutcome::Missing` added; `snapshots.json` is a JSON array, entries with a `title` or a non-core reason are never retained away; `document_recreate` does not overwrite a file that is back; resolve with equal texts writes no snapshot; `snapshot_base` added for the watcher's `deleted` snapshot.

Read first: `crates/lazuli-core/src/document.rs`, `crates/lazuli-cli/src/main.rs`, `crates/lazuli-cli/tests/document.rs`.
