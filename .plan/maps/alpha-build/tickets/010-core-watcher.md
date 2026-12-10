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

- [x] `watch` module and the worker exist, and the focus-regain hash re-check is a core function the shell can call.
- [x] **Done test:** `lazuli watch` running in one shell prints JSON lines for a file edited, renamed and deleted from another shell, and prints nothing for a `lazuli save` of its own.

## Answer

`watch` is in `lazuli-core` and `lazuli watch` is in the CLI.

- `watch(project, sink, options)` runs a 200 ms debouncer (`notify-debouncer-full`) into one worker per Project. The worker merges what is queued and takes the Project lock, so a save never interleaves with a reconcile. It reloads `binder.json` when its content differs from memory (unparsable or missing keeps memory), runs `reconcile_with` the rename hints, and emits `binder_changed`, `document_missing` (after writing the `deleted` snapshot) and `document_changed` (once per base and disk hash). Temp files, `.lazuli/` except `binder.json` (sync-conflict copies stay), and `.git` are ignored.
- Poll fallback: `force_poll`, or a failed recursive watcher, switches to `PollWatcher` every 2 s and logs it.
- `Project::document_recheck` is the focus-regain core function. It leaves the base, so a dirty editor still merges. `WatchHandle::recheck` sends it through the worker's queue.
- `lazuli watch <project> [--document X]` prints JSON lines (`outside_change` with the reconcile report, plus the events). `share_index` lets it tell another process's `lazuli save` from an edit, so a save prints nothing.
- Tests: 17 in `lazuli-core/tests/watch.rs`, 4 in `lazuli-cli/tests/watch.rs`, written to the portability rules. Gates pass locally.
- Excluded: `project.json` changes from outside (the architecture doc names no reaction); wiring `watch` into `open_project` and the focus-regain command is shell work.

Report: [010-core-watcher-report.md](../assets/010-core-watcher-report.md).

Timing: wall 12m, active 11m, user 0s, wait 0s, blocked 0s | setup 8m, implement 2m, audit 58s (2 rounds) | tools 66 (3 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 142k | cost $2.57 sonnet-5-5 + $0.02 haiku-5-5
