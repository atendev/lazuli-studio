# 008 Core architecture: decision report

Ticket: `.plan/maps/alpha-planning/tickets/008-core-architecture.md` (grilling, auto mode). Spec: `docs/core-architecture.md`. Grilling log: `assets/008-grilling-log.md`.

Process: the main thread wrote three rounds of questions with options and a recommendation each; a Sonnet grilling subagent answered (accept, pick another option, or flag). A pickup thread ran the council audit after a handoff. Gates used: wayfinder-runner auto mode; commit gate and CI skipped by the wayfinder-master brief (no remote, master merges).

## Grilling decisions

| # | Question | Options | Choice | Who |
|---|---|---|---|---|
| Q1 | Who holds the live text | a) UI EditorState, core keeps base + hash; b) core mirrors by deltas; c) core owns text | a, amended: one EditorState per Document so undo survives switching | main rec, grilling subagent |
| Q2 | Save model | a) auto-save 1 s debounce, 10 s cap, save on switch/blur/close/quit/binder action, plus Ctrl+S; b) explicit only; c) both with separate states | a, amended: 10 s cap fires while the debounce restarts; one save in flight | main rec, subagent |
| Q3 | Dirty | a) text differs from base; b) any edit since save | a, amended: a failed save does not move the base | main rec, subagent |
| Q4 | Detecting outside changes | a) recursive debounced watcher + SHA-256 compare; b) watcher + time window for own writes | a, amended: ignore `.lazuli/` internals except binder/project json, poll fallback, debounce joins atomic replace | main rec, subagent |
| Q5 | Outside edit to open Document | a) clean reloads silently, dirty three-way merges, conflict dialog; b) always dialog; c) last writer wins | a, amended: defer during IME/drag, frontmatter one hunk, second change updates dialog, snapshot cap | main rec, subagent |
| Q6 | Open Document deleted or moved | a) follow moves; deleted goes to missing with snapshot; b) recreate on next save | a, amended: missing-Document empty state with Recreate file | main rec, subagent |
| Q7 | Word count side | a) UI from Lezer tree, core later, shared fixtures; b) core over IPC; c) Rust WASM | a, amended: parity test | main rec, subagent |
| Q8 | Line endings and BOM | a) core envelope strips/restores; b) CodeMirror lineSeparator | a, amended: lone CR counts, never touch final newline | main rec, subagent |
| Q9 | Concurrency | a) one mutex per Project; b) actor per Project | a, amended: async commands | main rec, subagent |
| Q10 | Windows, processes, machines | a) single-instance, registry by canonical path, no lock file; b) lock file | a, amended: forwarded path opens a window; symlinks resolved | main rec, subagent |
| Q11 | Save failures and quitting | a) failed state, dialog once, retry; b) crash journal | a, with subagent FLAG: cancelling close can trap the writer, so add Retry, Save a copy, Close anyway (snapshot, `rescue/` fallback) | subagent changed rec |
| Q12 | Save states | a) saved, edited, saving (>300 ms), failed, conflict; b) saved/not saved | a, amended: idle clean always Saved | main rec, subagent |
| R2-Q1 | Rename with link rewrites | a) flush, journal, rename, rewrite each with hash check; b) no journal; c) per-file locks | a, amended: idempotent journal, failures stay listed, auto-save paused, rename refused if flush fails | main rec, subagent |
| R2-Q2 | IPC contract | proposed command, event and error lists | accepted, amended: Merged applied only if editor unchanged since send; Conflict is a result, not an error | main rec, subagent |
| R2-Q3 | Scale limits | a) 16 MB cap, poll fallback; b) always poll on network mounts | a | main rec, subagent |
| R2-Q4 | Snapshot policy | a) per-Item folder, `snapshots.json`, keep 20 automatic; b) no cap | a | main rec, subagent |
| R2-Q5 | Frontmatter ownership | a) plain editor text, core never writes it in v0.1.0; b) core parses, UI edits through commands | a | main rec, subagent |
| R2-Q6 | Core modules and CLI | proposed lists | accepted with additions | main rec, subagent |
| R3-Q1 | Watcher vs commands | one worker per Project, same lock, queued and coalesced | accepted | main rec, subagent |
| R3-Q2 | Name comparison | NFC + case fold on every OS; case-only rename via temp name, journaled | accepted | main rec, subagent |
| R3-Q3 | Format upgrades | backup skips snapshots, failed upgrade rolls back | accepted | main rec, subagent |

## Council audit

Two-seat auto mode: Gemini skipped (weekly quota used up). Claude seat on Haiku, GPT seat on gpt-6.1-sol.

| Round | Claude | GPT | Notes |
|---|---|---|---|
| 1 | DISAPPROVE 6 | APPROVE 9 | Claude: 2 blocking, 2 minor |
| 2 | APPROVE 8 | — | Claude only (dissenter): 2 minor |
| 3 | APPROVE 8 | APPROVE 10 | confirming round, both seats; Claude 1 minor |

Ledger:

| Id | Seat | Problem | Status | Fix or reason |
|---|---|---|---|---|
| 1 | claude, blocking | Cached EditorState could pair stale text with a fresh base after `document_open`, so a save would overwrite an outside edit made while the Document was not open | fixed | Cached states are always clean (leaving saves first; a failed save refuses the switch); `document_open` re-reads disk and the UI reloads the cache out of history when the hash differs |
| 2 | claude, blocking | Close anyway snapshots text that no command carries | fixed | New `snapshot_write(id, text, CloseAnyway \| Deleted)`; also used for a dirty editor when the file is deleted; module row and CLI `snapshot` command |
| 3 | claude, minor | No event for the file changing again during the conflict dialog | fixed | `document_changed` updates the dialog; `document_resolve` returns Conflict on a stale disk hash |
| 4 | claude, minor | No module owns notes, `attachment_add`, `save_copy` | fixed | `binder` moves notes on Empty Trash, new `attachments` module, `document` owns `save_copy` |
| 5 | claude, minor | `snapshot_write` failure path unstated | fixed | Window stays open; dialog drops Close anyway, keeps Retry and Save a copy |
| 6 | claude, minor | Empty Trash removes notes and snapshots without stated confirmation | declined | The spec says the Rust side handles Empty Trash and asks before calling the core; items go to the system trash. The round-3 restatement misread "it asks" as the UI |

Verdict: COUNCIL APPROVE, round 3, claude 8, gemini skipped, gpt 10. One minor problem declined (row 6).

## Surfaced tickets

None. Image paste (`attachment_add`) stays conditional on the build map keeping it in v0.1.0.
