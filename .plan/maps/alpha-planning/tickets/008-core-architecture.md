---
type: grilling
blocked_by: ["002", "004", "006"]
assets: ["008-grilling-log.md", "008-core-architecture-report.md"]
claimed_by: wayfinder-master-1796859488
claimed_at: 2026-12-09T23:39:00Z
---

## Question

How do the Rust core and the UI divide the work in v0.1.0? The core owns every disk read and write. Open: who holds the live document text while editing, the save model (auto-save interval, explicit save, both), what counts as dirty, how outside edits from Obsidian are detected and resolved, and the command and event list at the boundary.

## Done when

- [x] The command and event list for v0.1.0 is written down.
- [x] The save model and the outside-edit conflict policy are decided.
- [x] The core's module list and the CLI harness commands are named.

## Answer

Spec: `docs/core-architecture.md`. Decision record: `assets/008-core-architecture-report.md`.

- **Text:** the UI's CodeMirror `EditorState` holds the live text, one per Document so undo survives switching; nothing crosses IPC while typing. The core keeps the base (last text read or written) and its SHA-256 for the open Document. Cached states are always clean and are re-checked against disk on reopen. The core owns bytes: BOM and uniform CRLF are stripped and restored, so those files round-trip byte-identical.
- **Save model:** auto-save only, 1 s after the last edit, at least every 10 s while typing, and at once on switch, blur, close, quit and binder actions; File > Save (Ctrl+S) saves at once. Dirty means the text differs from the base. Saves send the whole text with the base hash; one in flight per Document. Five status-bar states: saved, edited, saving, failed, conflict. A failed save shows Retry and Save a copy; on close or quit also Close anyway, which snapshots the text.
- **Outside edits:** one debounced recursive watcher per Project (poll fallback), own writes recognised by hash, never by timing. Clean editor reloads silently; dirty editor saves and the core three-way merges (frontmatter one hunk); overlap opens the File changed outside Lazuli dialog (Keep mine / Use the outside version, loser snapshotted). Every save checks the base hash, so a missed event never overwrites. Deleted files go to `missing` with a Recreate file empty state; renames are journaled with link rewrites.
- **Boundary:** typed tauri-specta commands by Item id (app, binder, document groups, including `document_save`, `document_resolve`, `snapshot_write`), six events (`binder_changed`, `document_changed`, `document_missing`, `prefs_changed`, `menu`, `flush_request`), one `CoreError` enum shared with the CLI.
- **Core modules:** project, binder, reconcile, index, document, merge, links, names, atomic, watch, journal, snapshots, attachments, frontmatter, app_state, events, error. **CLI:** `new`, `tree`, `add`, `rename`, `move`, `trash`, `put-back`, `empty-trash`, `cat`, `save`, `snapshot`, `reconcile`, `watch`, hidden `save-loop` and `merge`, all with `--json`.
- **Why:** no IPC on the typing path keeps writing seamless; hashes, not timing, make outside-edit handling race-free; the base copy makes silent merges of Obsidian Properties edits possible.
- **Excluded:** explicit-save-only and core-owned text; lock files; a crash-recovery journal; a compare view in the conflict dialog; core frontmatter writes and a core word counter (both later, with the inspector and outline).

Timing: wall 2h43m, active 11m, user 0s, wait 3s, blocked 0s | grill 6m, audit 3m (3 rounds), gate 34s | tools 95 (11 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 144k | cost $4.30 opus-5-5 + $0.19 sonnet-5-5 + $0.02 haiku-5-5
