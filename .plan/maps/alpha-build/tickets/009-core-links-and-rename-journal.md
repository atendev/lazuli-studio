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
