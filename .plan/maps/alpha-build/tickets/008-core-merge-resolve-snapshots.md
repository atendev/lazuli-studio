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

- [x] `merge`, `snapshots`, `document_resolve`, `snapshot_write` and `document_recreate` exist; `Merged` and `Conflict` results replace the ticket 007 stub.
- [x] **Done test:** a CLI scenario saves from a stale base after an outside edit in another part of the file and prints Merged with both edits, then repeats with an overlapping edit and prints Conflict and leaves the disk file untouched.

## Answer

`merge`, `snapshots` and the `document` additions (`document_resolve`, `snapshot_write`, `snapshot_base`, `document_recreate`, `document_open_with_base`) are in `lazuli-core`, and a save from a stale base now returns `Merged` or `Conflict`. The merge uses the `similar` crate; adjacent-line edits merge, the frontmatter is one hunk, and an unterminated last line followed by more text is a Conflict. Snapshots go to `.lazuli/snapshots/<id>/` with UTC names and ` 2` suffixes, keep the 20 newest automatic ones (never a titled, non-core or path-named entry, and never the new one), set a damaged list aside as `snapshots.json.damaged`, and fall back to `rescue/` when the Project is read-only. Resolve writes nothing when the disk hash changed after the dialog and saves the losing side as `outside-conflict`; `ResolveOutcome::Missing` was added. The CLI has `snapshot`, hidden `merge` (exit 10 on conflict) and `save --base-file`. The Done test passes in `crates/lazuli-cli/tests/merge_snapshot.rs`. Report: [008 report](../assets/008-core-merge-resolve-snapshots-report.md). Audit: single seat (Gemini quota out, Copilot credits low), approved in round 3 with 8. Local gate `bun run ci` passed (271 Rust tests); no GitHub CI was run.

Timing: wall 13m, active 13m, user 0s, wait 0s, blocked 0s | implement 8m, audit 3m (3 rounds) | tools 65 (7 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 143k | cost $2.71 sonnet-5-5 + $0.03 haiku-5-5
