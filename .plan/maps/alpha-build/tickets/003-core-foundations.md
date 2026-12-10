---
type: task
blocked_by: ["001"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T03:25:00Z
---

## Question

Build the core's small shared parts: `error`, `events`, `names`, `atomic` and the `frontmatter` splitter.

## Decisions used

- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): CoreError kinds, `EventSink`, Names and case, Writes and the atomic module row, Frontmatter (splitter only).
- [Project format](../../alpha-planning/tickets/004-project-format.md): blocked names, Writes.
- [Tauri platform research](../../alpha-planning/tickets/006-tauri-platform-research.md): temp file, `persist`, fsync of file and folder.

## Tests

- Test-first. `names`: unit tests for every blocked character and name rule, Windows device names, the NFC plus case-fold clash check, and clash suffixes (`Untitled`, `Untitled 2`). proptest: the fold is idempotent and two names that differ only in case or normalization always clash.
- `atomic`: a write leaves either the old or the new bytes (the kill test lands in a later ticket); leftover temp files from its own writes are removed on request; a write into a read-only folder returns `Io` and leaves the target untouched.
- `frontmatter`: insta snapshots of the split for no block, an empty block, a block with comments, and an unclosed `---`; proptest: head + body always rejoins to the input bytes.
- `error`: each `CoreError` kind serialises to its serde tag.

## Done when

- [ ] `CoreError` is the serde-tagged enum with `NotAProject`, `FormatTooNew`, `Damaged`, `NameBlocked`, `NameTaken`, `NotFound`, `NotText`, `Io { message }`.
- [ ] `EventSink` trait with the six events as a typed enum; a test sink records events.
- [ ] `names`, `atomic` and `frontmatter` behave as the decision says; `frontmatter` never writes.
- [ ] **Done test:** `cargo nextest run -p lazuli-core` passes on Linux with the tests above. The Windows and macOS run of these tests is ticket 002's Done test.

## Answer

`error`, `events`, `names`, `atomic` and `frontmatter` are in `crates/lazuli-core` with 55 tests (`cargo nextest run -p lazuli-core`, also run at 30000 proptest cases). Every Done-when item holds; the Windows and macOS run stays with ticket 002.

- `CoreError` is tagged `kind` with the eight kinds, maps `io::Error`, and has an `exit_code()` (2 to 9) for the CLI.
- `Event` has the six events and `MenuAction` the eleven menu actions; `RecordingSink` is public for later tests. `BinderChanged.tree` is `serde_json::Value` until the binder ticket types it.
- `names`: blocked names (plus control characters), Windows device names, the fold (NFC plus case fold, std tables iterated to a fixed point, because `caseless` lags newer Unicode and one pass is not stable), clash checks, Folder-text checks, `Untitled` suffixes.
- `atomic::write` (temp file, fsync, persist, fsync folder, keeps an existing file's mode) and `remove_leftovers`.
- `frontmatter::split` only reads; an unclosed block is no block.

Council: APPROVE in round 1 (claude 8, gemini 8, gpt 9). Report: `assets/003-core-foundations-report.md`.

Timing: wall 11m, active 10m, user 0s, wait 47s, blocked 0s | implement 5m, audit 4m (1 round), gate 58s | tools 36 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 140k | cost $1.47 sonnet-5-5 + $0.01 haiku-5-5
