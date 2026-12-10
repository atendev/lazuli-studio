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

## Handoff

Branch `t3/alpha-build-005-core-binder`. Audit round: 0 (no council run yet). Context hit 166k, so work is `wip:` and does NOT compile yet.

**Written, uncompiled (red tests first, then code):**
- `crates/lazuli-core/src/binder.rs` (full: Section, Node, Origin, Binder, Parent, ItemKind, Trasher/SystemTrash/DirTrash, `impl Project` with item_create/rename/move/trash/put_back, trash_empty, binder_get, resolve_item, resolve_parent, item_path), `src/index.rs` (Index, hash_bytes).
- Tests: `crates/lazuli-core/tests/{binder,binder_prop,index}.rs`, `crates/lazuli-cli/tests/binder.rs`.
- Deps added to lazuli-core: ulid, sha2, trash. `atomic::sync_dir` is now `pub(crate)`.

**Left, in order:**
1. `lib.rs`: add `pub mod binder; pub mod index;`.
2. `project.rs`: replace `tree: BinderTree` with `pub(crate) binder: Binder` and add `pub(crate) index: Index`; make `root`, `lazuli_dir()`, `BINDER_FILE` `pub(crate)`; `read_binder` parses typed `Binder` (Damaged on failure); load `Index::load(lazuli).unwrap_or_else(|| Index::rebuild(&root,&binder))` in memory only; `ProjectView.tree: Binder`.
3. `events.rs`: `BinderChanged { tree: Binder }`, drop the alias; fix `tests/events.rs` (use `Binder::default()`), `tests/project.rs:272` (`view.tree.manuscript.is_empty()`).
4. `tests/binder.rs`: add `use lazuli_core::binder::Trasher;`.
5. CLI (`crates/lazuli-cli/src/main.rs`): add `add` (`--folder`, `--index`), `rename`, `move` (`--index`), `trash`, `put-back`, `empty-trash` (hidden `--trash-dir`, else SystemTrash). Items by path or `id:`. `--json` prints `{id,name,path}` for add, `{id,path}` for others, `{emptied:n}`. `tree` without `--json` prints indented text (section line, Folders end in `/`, 2-space indent), with `--json` the Binder JSON. Done test is in `tests/binder.rs` (CLI), needs an insta snapshot accepted (`cargo insta` or `INSTA_UPDATE=always`).
6. Run `LAZULI_BROWSER=chromium bun run ci` pieces: `cargo fmt`, clippy, `cargo nextest run`; accept snapshots (`binder_json_for_a_small_project...`).
7. Update `docs/core-architecture.md` only if behaviour differs; run council audit (round 1), write the decision report to `.plan/maps/alpha-build/assets/005-core-binder-report.md`, Timing close, resolution, push.

**Decisions made so far (for the report):** Document title vs file name (create/rename take the title); Trash/moves of Items already in Trash refused with NotFound, as are cycle moves and non-Folder destinations (no new CoreError kind); put-back with no origin goes to end of Manuscript; `Untitled Folder` for unnamed Folders; Empty Trash also moves non-dot strays in `Trash/`; index.json rebuilt in memory on open and written on next change; `trash_empty(&dyn Trasher)` takes the trasher; BinderChanged emission left to the command layer (ticket 012); proptest checks disk/tree/binder.json agreement directly because reconcile is ticket 006.

**Read first:** this ticket, `binder.rs`, `tests/binder.rs`, `project.rs` lines 95-260.
