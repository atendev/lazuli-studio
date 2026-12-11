---
type: task
blocked_by: ["018"]
assets: []
claimed_by: wfm-alpha-build-master-1796956780
claimed_at: 2026-12-11T02:40:22Z
---

## Question

Add the formatting commands and shortcuts for the forms v0.1.0 writes.

## Decisions used

- [Markdown dialect](../../alpha-planning/tickets/005-markdown-dialect.md): the Writes column. v0.1.0 has no toolbar and no Format menu, so these are keyboard shortcuts and CodeMirror commands (a build decision for this map; the shortcuts go in the app's help text and `docs/`).
- [Live preview scope](../../alpha-planning/tickets/014-live-preview-scope-v010.md): Forms in detail, lists (Enter continues, Tab and Shift-Tab follow the Document's existing indentation, numbers never renumbered).

## Tests

- Command tests on text and selection pairs: bold, italic, bold italic, strikethrough, underline `<u>`, inline code, highlight `==`, heading levels 1 to 6 and back to paragraph, block quote, bullet and numbered list toggles, scene break `* * *` with blank lines, link and Document link wrap.
- Toggling twice returns the original text; a command on an already-marked selection removes the mark; a command never changes lines outside the selection.
- Lists: Enter continues the marker and a second Enter on an empty item ends the list; Tab indents by the Document's existing indentation (2 spaces, 4 spaces or a tab); numbers are not renumbered.
- No shortcut collides with a menu accelerator (a test reads both tables).

## Done when

- [ ] The commands exist with documented shortcuts, all undoable as ordinary edits.
- [ ] **Done test:** the Playwright spec types a paragraph, applies bold, a heading and a list through shortcuts only, and the saved file matches the expected Markdown exactly.

## Handoff

Branch `t3/ui-formatting-commands`, wip commit on top of `0de6067`. Tag `wfm-alpha-build-020-1796956780`. Council rounds used: 0 (no audit yet). `bun install --frozen-lockfile` is already done in this worktree. Run Vitest with `LAZULI_BROWSER=chromium` (WebKit does not run on this host).

**Done (untested, `bun run tsc` passes):** `apps/desktop/src/formatting/` has `core.ts` (parseLine, selectedLines, protected-block check, `apply`), `inline.ts` (bold, italic, bold italic, strike, underline, code, highlight; caret exit on a second press; underline kept innermost), `blocks.ts` (headings 0 to 6, quote, scene break), `lists.ts` (bullet and numbered toggles, Enter continues, Tab and Shift-Tab), `links.ts` (link, Document link), `index.ts` (`FORMAT_COMMANDS` table, `LIST_KEYS`, `formatting()` keymap at `Prec.high`). It is wired into `editorController.ts` after `livePreview()`.

**Left, in order:**
1. Vitest browser tests in `src/formatting/*.test.ts` (use a real `EditorView`, selection markers `«»` in the text): every command on text and selection pairs; toggle twice returns the original; marked selection removes the mark; lines outside the selection never change; list Enter, empty Enter, Tab with 2 spaces, 4 spaces and a tab, no renumbering; undo restores. Check the Lezer node names the code assumes (`StrongEmphasis`, `Emphasis`, `Strikethrough`, `InlineCode`, `Link` with 4 `LinkMark`, `WikiLink`, `Setext…`, `FencedCode`) and fix what is wrong. Test that `[]()` parses as a Link.
2. Collision test: read `src-tauri/src/menu.rs?raw` accelerators and the `docs/v010-scope.md?raw` table, normalise `CmdOrCtrl` to `Mod`, assert none equals a `FORMAT_COMMANDS` or `LIST_KEYS` key. Also test `docs/formatting-shortcuts.md` lists every key.
3. Write `docs/formatting-shortcuts.md`; link it from `docs/markdown-dialect.md`; add a CHANGELOG line. No in-app help surface exists (Help menu is About only), so surface a ticket for in-app shortcut help (needs a design).
4. Playwright `tests/e2e/formatting.spec.ts` (copy `mockEditor` from `editor.spec.ts` with `document_open` returning empty text): type a heading, a paragraph with bold, a bullet list through shortcuts only. Expected save: `# A fine morning\n\nThe sea was **calm** today.\n\n- apples\n- pears`.
5. Run `bun run biome ci`, tsc, Vitest, Playwright. Then council audit (round 1), decision report to `assets/020-ui-formatting-commands-report.md`, commit, push, Timing close, record resolution, return DONE.

**Read first:** `src/formatting/core.ts`, `inline.ts`, the ticket's Tests section.
