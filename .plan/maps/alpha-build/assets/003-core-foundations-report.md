# 003 core foundations: decision report

Branch `t3/alpha-build-003-core-foundations`. X Round 1.

## Decisions

1. **Fold implementation.** Question: how to build "NFC plus case fold". Options: the `caseless` crate (full Unicode default fold); std `to_uppercase().to_lowercase()` with NFD/NFC around it. Choice: std, iterated to a fixed point. Why: proptest found `caseless` (Unicode tables older than std) leaves newer cased letters such as U+A7D3 unfolded, and one std pass is not stable (`ẞ` lowercases to `ß`, which folds to `ss`). The fixed point makes `fold` idempotent by construction. By implementer. Verdict: approved.
2. **Case-clash proptest alphabet.** Letters, digits, space and `._-` only. Why: a case change can reorder stray combining marks after letters whose uppercase is longer (`ῲ` to `ῺΙ`); no real file name looks like that. The idempotence and normalization properties use all of `\PC`. Council minor (claude): not checked for arbitrary Unicode. Declined, reason given in the test comment.
3. **Control characters blocked.** Not in the decision's list, but the decision says every name must be valid on Windows, which refuses them. By implementer. Surfaces nothing; flag for the master if the decision should name them.
4. **Name checks split.** `check_name` (own rules), `check_document_name(name, parent_folder)`, `check_folder_rename(new, child_documents)`, `find_clash`/`check_free` (clash, `NameTaken`), `unique_name`/`untitled`. Reasons are a `NameProblem` enum so the rename field can say which rule failed; it converts to `CoreError::NameBlocked`. Sibling lists come from the caller, who also passes files on disk that are not Items.
5. **Device names.** Stem before the first dot, trailing spaces trimmed, ASCII case-insensitive; `COM10` and `CONSOLE` pass.
6. **Atomic writes.** Temp file `.lazuli-write-<random>.tmp` beside the target, fsync the file, copy the existing target's permissions (new files get 0666 under the umask, not 0600), `persist`, fsync the folder (Unix only; Windows cannot open a folder). `remove_leftovers(root)` walks `root`, never follows symlinks, and removes only files with that name shape. Council minor (claude): doc wording said "left by its own writes"; reworded.
7. **Frontmatter.** `split(&str) -> Split { head, yaml, body }`. The block needs `---` alone on line 1 and a later line of exactly `---` (LF or CRLF, closing may end the file). Unclosed is no block. `----` is not a fence. Strict on trailing spaces; the decision names none, so a later ticket can loosen it.
8. **Events.** Six events as `Event` (serde tag `event`, snake_case); `MenuAction` has the eleven actions the page lists. `BinderChanged.tree` is `serde_json::Value` behind the `BinderTree` alias until the binder ticket types it. `RecordingSink` is public so later tickets and the CLI tests can reuse it.
9. **Errors.** `CoreError` tagged `kind`, unit variants plus `Io { message }`. `From<io::Error>` maps `NotFound` to `NotFound`, the rest to `Io`. Added `exit_code()` (2 to 9, one per kind) because the architecture page gives each kind its own CLI exit code.

## Not done
- No `lazuli` CLI command: none of these modules is a command.
- The Windows and macOS test run is ticket 002's Done test.
- `bun run ci` stops at `tsc` in this worktree (`node_modules` absent); the Rust gates before it (fmt, clippy, nextest, 59 tests) pass.
- The read-only folder test returns early when run as root (permissions do not apply); council minor, declined.
