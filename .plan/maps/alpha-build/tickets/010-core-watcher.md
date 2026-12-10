---
type: task
blocked_by: ["006", "008"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T08:30:00Z
---

## Question

Build `watch`: the debounced watcher, hash filter, poll fallback and the per-Project worker that serialises events with commands, then the CLI `watch` command.

## Decisions used

- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Detecting them, An outside edit to the open Document, The open Document moved, renamed or deleted, `binder.json` changed from outside, Concurrency inside the core.
- [Tauri platform research](../../alpha-planning/tickets/006-tauri-platform-research.md): watch parent folders, `notify-debouncer-full` 0.8, the hash is our own design.

## Tests

- Integration tests on temp folders. Lazuli's own save raises no `document_changed`; an outside edit raises exactly one, after the 200 ms debounce; an atomic replace by another program (write temp, rename over) is seen as an edit, not as a delete.
- A delete emits `document_missing` for the open Document and writes the `deleted` snapshot; a return of the file is an ordinary outside edit.
- The poll fallback runs when the recursive watcher is forced to fail, and logs it.
- A `binder.json` replaced from outside is reloaded and reconciled; an unparsable one keeps the in-memory binder.
- Ordering: 100 saves interleaved with 100 outside renames never corrupt `binder.json` and never drop an event (events are queued, not dropped).
- Sync conflict copies such as `binder.sync-conflict-*.json` are ignored and kept.

## Done when

- [ ] `watch` module and the worker exist, and the focus-regain hash re-check is a core function the shell can call.
- [ ] **Done test:** `lazuli watch` running in one shell prints JSON lines for a file edited, renamed and deleted from another shell, and prints nothing for a `lazuli save` of its own.
