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
