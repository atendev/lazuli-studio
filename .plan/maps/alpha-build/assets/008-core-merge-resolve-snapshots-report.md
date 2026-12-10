# Ticket 008: core merge, resolve, snapshots (decision report)

Branch `t3/core-merge-resolve-snapshots-1` (continues `t3/core-merge-resolve-snapshots`, handoff 1). Council: single seat (claude, haiku) because Gemini's weekly quota is used up and Copilot credits are 18. Approved in round 3 with 8. Repo rules: no repo workflow overrides the runner, so the runner's gates were used, with the commit gate and CI steps changed by the master's brief.

## Decisions

| # | Question | Options | Choice | By | Audit / declined |
|---|---|---|---|---|---|
| 1 | How to diff for the three-way merge | Hand-rolled LCS; the `similar` crate | `similar` (`capture_diff_slices`, Myers) | implementer | approved |
| 2 | Do edits on adjacent lines merge? | Conflict; merge | Merge. Only changes touching the same base lines conflict | implementer | approved |
| 3 | Frontmatter in the merge | Line by line; one hunk | The frontmatter head is one hunk, so an Obsidian Properties rewrite never overlaps a body edit | implementer (from the Obsidian behaviour check) | approved |
| 4 | An unterminated last line followed by more text | Merge; conflict | Conflict (cannot tell which line the other side extended) | implementer | approved |
| 5 | The `ResolveOutcome` for a file that is gone | Error; a variant | Added `ResolveOutcome::Missing`, matching `SaveOutcome::Missing` | implementer | approved |
| 6 | Resolve when both texts are equal | Snapshot anyway; none | No snapshot written | implementer | approved |
| 7 | `snapshots.json` shape | Object; array | JSON array. Entries with a `title` or a non-core reason are never retained away | implementer | approved |
| 8 | `document_recreate` when the file is back | Overwrite; read it | Never overwrites. It reads the file as an outside edit | implementer | approved |
| 9 | Snapshot for a deleted file | Build in the watcher; core helper | Added `snapshot_base` for the watcher's `deleted` snapshot | implementer | round 1 asked for a test, added |
| 10 | Read-only Project | Error; rescue fallback | `rescue/<project>/<id>-<time>.md`, set by `set_rescue_dir` (hidden `--rescue-dir` in the CLI) | implementer | approved |
| 11 | CLI stale base | New command; flag | `save --base-file <file>` using `document_open_with_base`; conflicts with `--base` | implementer | approved |
| 12 | CLI conflict exit | 0; 10 | Hidden `merge` exits 10 on conflict. `save` still prints Conflict and exits 0 (a conflict is a normal result) | implementer | approved |
| 13 | Retention safety | Trust the list; plain names only | Only plain file names can be deleted; a path in `file` is never touched (round 1 blocking, mutation-checked in round 2) | council round 1 and 2 | fixed |
| 14 | Retention vs the new snapshot | Sort by time; protect the new one | The new snapshot is never deleted and exactly 20 stay | council round 1 and 2 | fixed |
| 15 | Damaged `snapshots.json` | Replace; set aside | Renamed to `snapshots.json.damaged`, `.damaged 2`, ... | council round 1 and 2 | fixed |

## Audit rounds

- Round 1: DISAPPROVE 6. Blocking: retention could delete a path from a hand-edited list. Minor: new snapshot could be retained away; damaged list dropped; weak test name; `snapshot_base` untested. All fixed or answered.
- Round 2: DISAPPROVE 6. Blocking: the path test checked the wrong folder and passed without the guard. Minor: 21 kept; `.damaged` overwritten. All fixed; mutation check shows the test now fails without the guard.
- Round 3: APPROVE 8. One minor, declined.

## Declined minor problems

- Round 1 (weak proptest): the "never lose a line" proptest checks `contains` on lines. Two companion proptests (symmetry, drops only removed lines) cover the rest. The misleading test name was renamed.
- Round 3: `set_damaged_list_aside` checks `exists` then renames, which is not atomic. One process owns a Project, and the window is tiny.

## Gates

Local: `cargo fmt`, `clippy -D warnings`, `cargo nextest` 271 pass, `LAZULI_BROWSER=chromium bun run ci` pass (tauri-driver smoke skipped on this host). No GitHub CI started, no PR, nothing merged.
