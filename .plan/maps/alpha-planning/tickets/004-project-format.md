---
type: grilling
blocked_by: ["003"]
undermined_by: ["011"]
assets: []
claimed_by: wayfinder-master-1796824780
claimed_at: 2026-12-09T22:33:14Z
---

## Question

What exactly is on disk in a Lazuli project? The settled direction (see `docs/adr/0001-native-markdown-project-format.md`): one folder, Markdown documents with YAML frontmatter, folders mirroring the binder, and binder order plus Lazuli-only data in one hidden `.lazuli/` folder.

## Done when

- [x] The folder layout is written down: manuscript, research, trash, attachments, `.lazuli/`.
- [x] The `.lazuli/project.json` (or equivalent) schema: tree order, document identity (stable id or path), format version.
- [x] The frontmatter keys Lazuli owns (title, synopsis, label, status, keywords, include-in-compile and so on), where notes for a document live, and the rule for unknown keys (kept verbatim).
- [x] What happens when a file is added, renamed or deleted outside Lazuli.
- [x] The format leaves room for later features (snapshots, targets, collections) without a breaking change.

## Answer

The format is written in `docs/project-format.md` (format version 1), with the id decision in `docs/adr/0003-item-ids-in-lazuli-folder.md` and the decision report in `assets/004-project-format-report.md`.

- **Layout.** A Project is a folder holding `.lazuli/project.json`. Sections `Manuscript/`, `Research/`, `Trash/` at the root with fixed names. Pasted images go to `Research/Attachments/`, an ordinary Folder. Root files outside the sections and dot-names are never touched.
- **Identity and order.** Each Item has a ULID kept only in `.lazuli/binder.json`, which holds the tree by on-disk name, Trash origins and a `missing` list. `.lazuli/index.json` holds content hashes as a git-ignored cache. `project.json` holds the integer `format`, the label list and the status list.
- **Writer's files.** Title is the file name. A Folder's text is `<Folder>/<Folder name>.md`. Lazuli owns flat frontmatter keys `synopsis`, `label`, `status`, `keywords`, `compile`, writes only non-default values by line edit, and keeps every unknown key verbatim. Document notes live in `.lazuli/notes/<id>.md`.
- **Outside changes.** A nine-step reconcile on open and on watcher events: same path, live rename events, returning path, hash match for renames while closed, Folder renames while closed, new entries appended, empty Folders recreated, vanished Items kept in `missing` with their notes. A file renamed and edited while closed comes back as a new Item.
- **Room for later.** New keys and files never bump `format`; a table places targets, custom metadata, snapshots, collections, compile settings, history and non-Markdown metadata.
- **App state.** Restore state and the list of open Projects live outside the Project in the app data `state.json`, for the v0.1.0 feature scope.

Excluded: multi-window locking, sync conflicts and outside edits to an open Document (core architecture); starting label and status lists (v0.1.0 feature scope); importer mappings (v0.2.0).

Timing: wall 58m, active 13m, user 42m, wait 1m, blocked 0s | grill 46m, implement 2m, audit 8m (3 rounds) | tools 96 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 156k | cost $4.81 opus-5-5 + $0.03 haiku-5-5
