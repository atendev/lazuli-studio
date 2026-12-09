# 0003. Item ids live in `.lazuli/`, not in frontmatter

Date: 2026-12-09. Status: accepted.

## Context

Binder order, Document notes and later features (snapshots, collections, targets) need a key for each Item that survives a rename. A Project can sit in an Obsidian vault, where writers rename and move files while Lazuli is closed. Obsidian keeps unknown frontmatter keys, so an id in frontmatter would survive any outside rename. But it would show as a property on every note in Obsidian, and a Folder with no text has no file to hold it. Using the path as the identity is simplest, but every outside rename would lose the Item's place and data.

## Decision

Each Item gets a ULID that lives only in `.lazuli/binder.json`, which also holds the tree by on-disk name. Nothing is added to the writer's files. Lazuli matches outside renames in three ways. While the Project is open, it uses the file watcher's rename events. On open, a new file whose bytes exactly match one vanished Item's last saved hash (kept in the `.lazuli/index.json` cache) takes that Item's id. A file that comes back at a missing Item's old path also takes its id back. A vanished Item is kept in a `missing` list, not forgotten. The full rules are in `docs/project-format.md`.

## Consequences

- Writers see only the frontmatter keys they set. Obsidian's Properties panel stays clean.
- A file renamed and edited while Lazuli was closed comes back as a new Item at the end of its Folder. Its old id, place and notes wait in `missing`. A later UI can let the writer reattach them.
- The core needs a reconcile step on open and on watcher events, plus a SHA-256 of each file it reads or writes.
- Sync tools can produce conflicted copies of `binder.json`. Handling them belongs to the core architecture.
- Moving to frontmatter ids later would mean writing a key into every Document, which is the change this ADR avoids.
