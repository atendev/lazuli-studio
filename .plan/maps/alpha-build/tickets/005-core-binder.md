---
type: task
blocked_by: ["004"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T04:30:00Z
---

## Question

Build `binder` and `index`: the tree with ULIDs, create, rename, move, trash, put back and Empty Trash, with CLI commands. Link rewriting is wired in a later ticket.

## Decisions used

- [Project format](../../alpha-planning/tickets/004-project-format.md): Items on disk, `binder.json`, `index.json`, Trash.
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): `binder` module row (Empty Trash also moves notes and snapshot folders to the system trash), Names and case, CLI `add`, `tree`, `trash`, `put-back`, `empty-trash`.
- Folder text: created on first typing, not by `item_create`. Image paste is not in v0.1.0 (see the map's Decisions), so there is no `attachments` module.

## Tests

- Test-first on temp folders. Creating a Document names it `Untitled`, `Untitled 2` and so on within its Folder, and the id is a ULID that is never reused after trash and empty.
- Rename and move refuse blocked and clashing names (including a case-only clash with a file that is not an Item) and leave disk and `binder.json` unchanged on refusal. A case-only rename goes through a temporary name.
- Trash records the origin; put back restores place, and on a clash renames and keeps the Item's id.
- Empty Trash moves files, notes and snapshot folders to the system trash (the test injects a trash directory instead of the real one).
- proptest: any sequence of create, rename, move and trash keeps `binder.json` and disk in agreement, so reconcile on the result reports no change.
- insta snapshot of `binder.json` for a small Project.

## Done when

- [ ] `binder` and `index` modules exist, with `item_create`, `item_rename`, `item_move`, `item_trash`, `item_put_back`, `trash_empty` and `binder_get`.
- [ ] `lazuli add`, `tree`, `trash`, `put-back`, `empty-trash` work, with `rename` and `move` accepted but link rewrites arriving in ticket 009.
- [ ] **Done test:** a CLI scenario creates a Project, adds a Folder and two Documents, reorders one, trashes and puts it back, empties the Trash, and the final `tree` output and disk agree with an insta snapshot.

From 003: `BinderChanged.tree` in `events` is `serde_json::Value` until this ticket types it. Replace it with the real Binder tree type.

## Answer

`binder` and `index` are in `lazuli-core`: ULID Items, `item_create`, `item_rename`, `item_move`, `item_trash`, `item_put_back`, `trash_empty(&dyn Trasher)` and `binder_get`, with Trash origins and a hash cache rebuilt in memory on open. `BinderChanged.tree` is now the typed `Binder`. The CLI has `add`, `tree` (text, or JSON with `--json`), `rename`, `move`, `trash`, `put-back` and `empty-trash` (hidden `--trash-dir`); rename and move do no link rewrites yet (ticket 009). The Done test is an assert_cmd scenario checked against an insta snapshot and the disk.

Decisions: a Document is named by its title and `.md` is added; moves into Trash, cycles and non-Folder destinations are refused with NotFound; put back lands at the old index, or the end of Manuscript with no origin; Empty Trash keeps the tree pruned if `binder.json` cannot be written, because system-trash moves cannot be undone. Excluded: new `CoreError` kinds, emitting events from the core (ticket 012), reconcile as the proptest oracle (ticket 006). 137 workspace tests pass; fmt and clippy are clean. Report: [005 report](../assets/005-core-binder-report.md).

Timing: wall 17m, active 17m, user 0s, wait 0s, blocked 0s | implement 13m, audit 2m (2 rounds), fix 41s | tools 74 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 168k | cost $3.45 sonnet-5-5 + $0.02 haiku-5-5
