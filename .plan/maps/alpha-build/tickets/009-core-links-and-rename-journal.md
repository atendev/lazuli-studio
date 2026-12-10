---
type: task
blocked_by: ["005", "007"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T05:50:00Z
---

## Question

Build `links` and `journal`: find and rewrite links on rename, move and Trash clash renames, with the rename journal and crash recovery, and wire them into the binder's rename and move.

## Decisions used

- [Markdown dialect](../../alpha-planning/tickets/005-markdown-dialect.md): `docs/markdown-dialect.md`, Links between Documents and Rename and move; [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Rename, move and trash with link rewrites (the five steps), Names and case.
- Input, not a blocker: [Dialect check in Obsidian](../../alpha-planning/tickets/012-dialect-check-in-obsidian.md). If it has an Answer when this ticket starts, build to the corrected `docs/markdown-dialect.md`. If not, build to the page as it stands and add a follow-up ticket if the check later disagrees.

## Tests

- Test-first with shared fixtures in `fixtures/links/` (Markdown files with the expected resolution and rewrite), which the UI parity test in ticket 019 reuses.
- Resolution order: full path, then unique file name, then unique path ending, then shortest path with the ambiguity flag. The `[[A/B]]` versus `[[X/A/B]]` example from the dialect passes.
- Rewrite: wikilink and embed targets keep `#Heading`, `#^id` and `|text`; Markdown links get `%20` paths; lines with no link are byte-identical; a clash rename rewrites the other Document's links to their shortest unique endings.
- Journal: kill the process between steps 3 and 4 (the CLI in a child process) and on the next open the journal finishes, reconcile runs after, and no link is rewritten twice. A Document that fails to rewrite stays in the journal and is reported while the rest finish.
- The core never sees the open editor, so the rule that a rename is refused when the open Document's save fails is the UI's and is tested in ticket 017.

## Done when

- [ ] `links` and `journal` exist and `item_rename`, `item_move` and the Trash clash rename call them under the Project lock.
- [ ] **Done test:** the CLI renames `Chapter 1` to `Opening` in a fixture Project of 20 Documents, every link in the fixture resolves to the same Document before and after, and a second run of the recovery changes nothing.

## Handoff

Branch `t3/core-links-rename-journal`. Work is committed as `wip:` (see `git log -1`). Council round count so far: 0 (no audit yet). Tag `wfm-alpha-build-009-1796871024`.

**Done**
- `crates/lazuli-core/src/links.rs`: `LinkIndex` (resolve, shortest), `find_links`, `rewrite_links`, 8 unit tests pass.
- `crates/lazuli-core/src/journal.rs`: journal file, `begin_rewrite`, `finish_rewrite`, `abort_rewrite`, `recover_journal`, `LinkReport` (`Project::link_report()`). Test hook: debug builds exit 86 after the disk rename when `LAZULI_TEST_CRASH_AFTER_RENAME` is set.
- Wired into `binder.rs` `item_rename`, `item_move`, `item_trash`, `item_put_back` (closure + `settle_rewrite`); `project.rs` field `link_report` and `recover_journal()` before reconcile; `lib.rs` modules.
- CLI `report_item` prints link rewrites; `reconcile` prints recovery on stderr.
- Fixtures: `fixtures/links/{README.md,resolution.json,rewrite/*,novel/}` (novel = 20 Documents). `crates/lazuli-core/tests/links_fixtures.rs` passes. All 220 earlier tests passed after wiring.

**Left, in order**
1. Core integration tests `crates/lazuli-core/tests/links.rs` on a temp copy of `fixtures/links/novel`: rename `Chapter 1` to `Opening` (every link resolves to the same Document before and after, keyed by Item id; a link-free Document is byte-identical; journal file gone; reopen changes nothing); Folder rename `Part 1` to `Act One`; Trash clash (trash Part 1/Scene A then Part 2/Scene A, links still resolve); failure case (chmod 555 on `Research/Sources`, report lists 2 failures, journal keeps them, restore perms, reopen finishes it) under `#[cfg(unix)]`.
2. CLI test `crates/lazuli-cli/tests/links.rs`: `lazuli rename` with the crash env var exits 86, journal exists, links not yet rewritten; `lazuli reconcile` finishes it; second run changes nothing; Done test (20-Document rename, links resolve same, rerun no-op).
3. Known limits to record in the report: Folder text files are not Documents for linking; image links are not rewritten; a crash between disk rename and `binder.json` write leaves reconcile to match by hash (a moved Document that also had links gets a new hash).
4. `cargo clippy`, `bun install`, `LAZULI_BROWSER=chromium bun run ci`.
5. Council audit (5 rounds max), decision report at `.plan/maps/alpha-build/assets/009-core-links-and-rename-journal-report.md`, Answer section, Timing close, commit, push branch (no force), return DONE.

**Read first:** `journal.rs`, `links.rs`, the wiring diff in `binder.rs` (`git diff master-branch -- crates/lazuli-core/src/binder.rs`).
