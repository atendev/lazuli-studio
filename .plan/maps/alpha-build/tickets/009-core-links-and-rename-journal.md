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

- [x] `links` and `journal` exist and `item_rename`, `item_move` and the Trash clash rename call them under the Project lock.
- [x] **Done test:** the CLI renames `Chapter 1` to `Opening` in a fixture Project of 20 Documents, every link in the fixture resolves to the same Document before and after, and a second run of the recovery changes nothing.

## Answer

`links` and `journal` are in `lazuli-core`. `LinkIndex` resolves a link (full path, unique name, unique path ending, shortest path with the ambiguity flag) over every Document including Trash. `rewrite_links` changes only a link that no longer reaches the same Document, to that Document's shortest unique ending, and leaves every other byte alone. `item_rename`, `item_move`, `item_trash` and `item_put_back` write `.lazuli/rename-journal.json`, do the disk change and `binder.json`, then rewrite each Document atomically with a hash skip. A Document that fails stays in the journal and is reported, and opening a Project finishes the journal before reconcile. The CLI prints the link report. Tests: shared `fixtures/links/` (also the 20-Document `novel/` Project), a crash after the disk rename (exit 86) and a crash after 3 rewrites (exit 87), both finished by `lazuli reconcile` with a no-op second run. Limits: Folder text files are not linked, image links are not rewritten, and a crash between the disk rename and `binder.json` is left to reconcile's hash match. Audit: Claude seat only (Gemini and GPT out of quota), round 2 APPROVE 8. Report: `assets/009-core-links-and-rename-journal-report.md`.

Timing: wall 15m, active 15m, user 0s, wait 0s, blocked 0s | implement 12m, audit 2m (2 rounds) | tools 79 (8 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 155k | cost $3.17 sonnet-5-5 + $0.02 haiku-5-5
