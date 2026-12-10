# Ticket 007: core document save, decision report

Audit: single seat (Claude, haiku) because Gemini's weekly quota is used up and Copilot has 18 credits left. Round 1 DISAPPROVE 7, round 2 APPROVE 9. Gemini and GPT skipped.

## Decisions

1. **Where the open Document lives.** Options: a separate session type, or a field on `Project`. Chose `Project.document: Option<OpenDocument>` (id, base hash, envelope), because a window is bound to one Project. Main thread. Touches `project.rs` by one field and one initialiser.
2. **A save with unedited text writes nothing.** Options: follow step 2 literally (write when disk hash equals base), or return `Unchanged` when the text equals the decoded disk text. Chose the second, because a mixed-ending file must be written only after a real edit. Main thread.
3. **Unchanged adopts the disk's envelope and hash.** When the disk already holds the text, the base moves to the disk bytes and takes their BOM and line ending. Main thread.
4. **Line-ending choice for mixed files.** Most common ending wins. Ties prefer LF, then CRLF, then CR. A lone CR counts as an ending, so a file made only of lone CRs is written back with CR. Main thread. Tie test added after the audit.
5. **`Unchanged` carries the new hash**, and `SaveOutcome` has a `Merged` variant that nothing produces yet, so ticket 008 keeps the same type. Main thread.
6. **The step 4 stub.** A changed disk with different text returns `Conflict { disk_text, disk_hash }` and writes nothing. A disk that turned non-UTF-8 returns `NotText`.
7. **Text sent to save is normalised** (CRLF and lone CR become LF) before encoding. Raised as blocking by the council seat in round 1, fixed with `normalise()`. It also applies to `save_copy`.
8. **`save_copy` uses the open Document's BOM and line ending**, plain UTF-8 with LF when none is open. It writes atomically and does not create folders. Main thread.
9. **A save that would grow past 16 MB** returns `NotText` and writes nothing.
10. **Index cache.** Save and Unchanged update `index.json` best effort, like the binder does. Main thread.
11. **CLI shape.** `cat` prints text on stdout and `hash <hex>` on stderr (JSON mode prints `{text, hash}`), so stdout pipes into `save`. `save` reads stdin, opens the Document, uses the open hash as base unless `--base` is given, prints the save result and exits 0 for every result (Conflict and Missing are normal results). Errors use the existing exit codes (NotText is 8, NotFound is 7).

## Minor problems declined or rebutted

- fsync not visible in `document.rs`: rebutted, `atomic::write` does the file fsync and the folder fsync.
- The CLI default base is the hash read a moment earlier, so only `--base` detects an outside change: declined, matches `save [--base <hash>]` in the architecture.
- The failed-write test returns early for a user who ignores file permissions (root): declined, it runs and passes for the normal user.

## Evidence

`cargo nextest run -p lazuli-core -p lazuli-cli`: 179 passed. fmt and clippy `-D warnings` clean. New tests: 32 core tests including three proptests (unedited byte-identical for BOM/CRLF/LF text, edited uniform file keeps BOM and ending, any valid UTF-8 unedited) and 12 assert_cmd tests including the Done test (one edited line in a CRLF+BOM chapter, byte diff limited to that line). CI steps skipped by the master's instructions.
