# Ticket 009: core links and rename journal, decision report

Audit: single seat (Claude, haiku) because Gemini's weekly quota is used up and Copilot has 18 credits left. Gemini and GPT skipped. Rounds and verdicts are in the last section.

## Decisions

1. **When a link is rewritten.** Options: rewrite every link to a moved Document, or rewrite only a link that no longer resolves to the Document it resolved to. Chose the second, so lines with no changed link stay byte-identical and a link that still works keeps the author's spelling. A rewritten target becomes the Document's shortest unique path ending. Main thread.
2. **Resolution over the whole tree.** `LinkIndex` covers every Document in Manuscript, Research and Trash, in tree order. Order of match: exact full path, unique file name, unique path ending, shortest path (first in code-point order) with the ambiguity flag. Names compare through `names::fold`. Main thread.
3. **Two indexes, same positions.** `rewrite_links(text, old, new)` takes an index before and an index after the change over the same Documents. The Document's id never enters the module, so it needs no binder. Main thread.
4. **Anything inside code is not a link.** `find_links` skips fenced and inline code. A case with `[[Chapter 1]]` in backticks is in `fixtures/links/rewrite/`. Main thread.
5. **Journal shape.** `.lazuli/rename-journal.json` holds the operation, the item's old and new path, every Document's old and new path, and for each Document to rewrite its before and after hash. Re-running skips a Document whose hash is already the after hash, so no link is rewritten twice. Main thread.
6. **Failures stay in the journal.** A Document that cannot be written is listed in `LinkReport.failed`, stays in the journal and the others go on. The next change to the Project finishes the journal first and is refused if it cannot. Opening the Project finishes it before reconcile. Main thread.
7. **Damaged journal.** A journal that does not parse is moved to `rename-journal.damaged.json` and reported, so the Project still opens. Main thread.
8. **Rename that never happened.** If the journal is on disk but the item is not at its new path (crash between steps 2 and 3), the journal is dropped. A case-only rename stopped between its two renames is finished. Main thread.
9. **Periodic saves.** The journal is rewritten every 32 Documents during step 4 so a long run does not repeat work after a crash. The hash skip is what guarantees no double rewrite; the periodic save only saves work. Main thread.
10. **Wiring.** `item_rename`, `item_move`, `item_trash` and `item_put_back` call `begin_rewrite`, then the disk change and `binder.json`, then `finish_rewrite`. A failed disk change calls `abort_rewrite`. The Project lock is the one the caller already holds. Main thread.
11. **Crash hooks, debug builds only.** `LAZULI_TEST_CRASH_AFTER_RENAME` exits 86 after the disk rename (between steps 3 and 4 of the architecture page). `LAZULI_TEST_CRASH_AFTER_REWRITES=<n>` exits 87 after n Documents are rewritten. Both are compiled out of release builds. Added after the audit's round 1 for the second one. Council seat and main thread.
12. **CLI.** `rename`, `move`, `trash` and `put-back` print `rewrote links in N Documents` and each failure; `reconcile` prints `finished an interrupted rename` on stderr when it recovered a journal. JSON output carries the `links` report. Main thread.
13. **Fixture project.** `fixtures/links/novel/` has 20 Documents with every link form, plus an empty `binder.json` and a `.gitignore` for the index. Ids come from the first open. Main thread.
14. **Dialect check in Obsidian** has no Answer yet, so this builds to `docs/markdown-dialect.md` as it stands. Main thread.

## Known limits (recorded, not fixed)

- A Folder's text file is not a Document for linking.
- Image links (`![](x.png)`) are not rewritten.
- A crash between the disk rename and the `binder.json` write leaves reconcile to match the moved Document by hash. A moved Document that also had its links rewritten has a new hash, so it may come back as a new Item.
- Debug-only crash hooks are not part of the release build, so the crash tests are gated on `debug_assertions`.

## Tests

- `crates/lazuli-core/src/links.rs`: 8 unit tests.
- `crates/lazuli-core/tests/links_fixtures.rs`: the shared resolution and rewrite fixtures.
- `crates/lazuli-core/tests/links.rs`: rename of `Chapter 1` to `Opening` in the 20-Document Project (every link resolves to the same Document by id, a link-free Document is byte-identical, journal gone, reopen changes nothing), Folder rename, move, two Trash clashes with put back, a read-only directory that makes two Documents fail and is finished on the next open.
- `crates/lazuli-cli/tests/links.rs`: the Done test; a crash after the disk rename finished by `reconcile`; a crash in the middle of the rewrites finished by `reconcile` with no Document rewritten twice.
- Local gate: `LAZULI_BROWSER=chromium bun run ci` passed with 232 Rust tests. The smoke suite was skipped (no xvfb or tauri-driver on this host).

## Minor problems declined

- Round 2, claude seat: the mid-rewrite crash test does not prove the hash skip in `rewrite_one` on its own, because a second rewrite would find no stale link and change nothing anyway. Declined as a code change: the contract (bytes of already-rewritten Documents stay put, no link rewritten twice) is what the test checks, and the hash skip is a second guard. The test comment and this report now say so.

## Audit

See the ticket's Answer for the final line. Round 1: DISAPPROVE 6, with two blocking problems (no test for a crash in the middle of the rewrites; the periodic journal save and the hash skip were unexercised) and one minor (the read-only test passes silently as root). Fixed with the `LAZULI_TEST_CRASH_AFTER_REWRITES` hook, a new CLI test and an explicit skip note. Round 2: APPROVE 8, one minor declined (above). Claude seat only; Gemini and GPT skipped.
