# 020 ui-formatting-commands: decision report

Branch `t3/ui-formatting-commands-1`, built from wip `e08e1cc`. Council: single mode (Gemini weekly quota used up, Copilot credits 18), Claude seat only. Round 1: APPROVE 8. Round 2 (confirming the fix): APPROVE 8.

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| Where do the commands live? | in `editorController`, or a `formatting/` module | `apps/desktop/src/formatting/` (core, inline, blocks, lists, links, index), wired at `Prec.high` after `livePreview()` | implementer (handoff) |
| How is a mark found to toggle off? | regex on text, or the Lezer parse tree | parse tree (`StrongEmphasis`, `Emphasis`, `Strikethrough`, `Underline`, `Highlight`, `InlineCode`, `Link`, `WikiLink`) | implementer |
| Underline against other marks | outermost, or innermost | always innermost, since Obsidian does not read marks inside `<u>` | implementer |
| Selection inside a code block | collapse to caret, or leave | left unchanged (bug found by tests: it collapsed; fixed) | implementer |
| Second press of a mark key at the mark's end | write another pair, or step out | steps out of the mark (a selection-only transaction; fixed, it was dropped) | implementer |
| Indent for Tab | fixed, or the Document's own | first indented list line's whitespace, else a tab; quote prefix excluded (bug found: the quote's space counted as an indent; fixed) | implementer |
| Key choices | see `docs/formatting-shortcuts.md` | Mod-b, i, u, e; Mod-Alt-b, 0 to 6, q, k, Enter; Mod-Shift-x, h, k, 7, 8 | implementer |
| Test seam | real `EditorView`, or state plus fake dispatch | state with the app grammar and history, driven without a view (`testing.ts`), with `«»` and `‸` markers | implementer |
| Collision test | one table, or both | reads `menu.rs` and the `v010-scope.md` table, normalises `CmdOrCtrl` to `Mod`; also checks the docs table equals the commands | implementer |
| In-app shortcut help | build now, or a ticket | surfaced as a ticket (needs a design); `docs/` carries the table | implementer |

Audit problems:
- Round 1, minor: e2e save assertion is at the mocked IPC boundary. Declined: every spec in the repo asserts there, and the core save path has its own tests.
- Round 1, minor: `setHeading` on an indented plain line drops the indent. Declined: 4 spaces or a tab is code, and 1 to 3 spaces on a heading mean nothing.
- Round 1, minor: collision test read only `CmdOrCtrl` accelerators. Fixed (commit `cafc0e3`): it reads every accelerator and fails on an unexpected form.
- Round 2, minor: a future non-accelerator `Some("…")` in `menu.rs` would fail the test. Declined: all 20 matches are accelerators now, and the failure message names the form.
- Round 2, minor: no test takes a save through the app to disk. Declined: same as the first.

Checks: biome ci clean, tsc clean, Vitest 435 pass (173 in `src/formatting`, plus the collision tests), Playwright 25 pass, run with `LAZULI_BROWSER=chromium`.
