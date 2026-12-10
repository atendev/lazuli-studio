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
