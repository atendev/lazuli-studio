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

## Handoff

Branch `t3/core-file-watcher`. Context hit the limit before the audit. Council audit round count so far: 0.

Done (committed, tests pass, `LAZULI_BROWSER=chromium bun run ci` passes locally):
- `crates/lazuli-core/src/watch.rs`: `watch(project: Arc<Mutex<Project>>, sink, WatchOptions) -> WatchHandle` (`mode()`, `recheck()`, drop stops). `notify-debouncer-full` 0.8, 200 ms; poll fallback (`force_poll`, `poll_interval`) with log; worker coalesces queue, takes the Project lock, reloads `binder.json` if content differs (unparsable/missing keeps memory), `reconcile_with(rename hints)`, emits `binder_changed`, `document_missing` (plus `deleted` snapshot from base) and `document_changed` (deduped per base+disk hash). Ignores temp files, `.lazuli/*` except `binder.json`, `.git`. `share_index` reloads the on-disk hash cache (used by the CLI so another process's save prints nothing).
- `document.rs`: `document_id()` and `document_recheck()` (the focus-regain core function; base does not move).
- CLI `lazuli watch <project> [--document X]`: JSON lines (`outside_change` with the reconcile report, plus the events); readiness line on stderr.
- Tests: `crates/lazuli-core/tests/watch.rs` (17), `crates/lazuli-cli/tests/watch.rs` (4).

Left, in order:
1. Run `council-audit` on the ticket's Done-when, map Notes and the diff against `wayfinder/alpha-build-master` (round 1). Fix and repeat up to 5 rounds.
2. Check portability by reading: tests use only `std::fs`; no unix-only code. The `relative()` helper in `watch.rs` handles `\\?\` prefixes untested on Windows.
3. Write `.plan/maps/alpha-build/assets/010-core-watcher-report.md` (decisions: content comparison for `binder.json` instead of a stored hash; `document_recheck` leaves the base so a dirty editor still merges; `share_index` flag for cross-process CLI; dedupe key base+disk hash; project.json changes ignored; `.git` ignored; CLI prints the reconcile report as `outside_change`). No unslop.
4. Run the Timing close, delete this Handoff section, add `## Answer` to the ticket, commit, push the branch (no force, no PR), return DONE with the Decisions line.

Possible surfaced tickets: desktop shell wires `watch` into `open_project` and a focus-regain command (ticket 014 or the UI shell); project.json outside changes are ignored.

Files to read first: `crates/lazuli-core/src/watch.rs`, `crates/lazuli-core/tests/watch.rs`, `crates/lazuli-cli/tests/watch.rs`.
