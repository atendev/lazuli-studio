---
type: task
blocked_by: ["017"]
assets: []
claimed_by: wfm-alpha-build-master-1796905455
claimed_at: 2026-12-10 14:09 UTC
---

## Question

Build the live preview for the forms v0.1.0 renders, the partial rule and the kept-form source style, with the Lezer parse tree the later tickets share.

## Decisions used

- [Markdown dialect](../../alpha-planning/tickets/005-markdown-dialect.md) and [Live preview scope](../../alpha-planning/tickets/014-live-preview-scope-v010.md): `docs/markdown-dialect.md`, Live preview in v0.1.0 (the eight-part partial rule, Forms in detail, the second table) and `design-system/components.md`, Live preview, v0.1.0.
- [Editor feel prototype](../../alpha-planning/tickets/002-editor-feel-prototype.md): markers hide until the cursor touches the element; line marks reveal per line; the CodeMirror document is the source text, so rendering never changes the file.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- Editor live preview

## Tests

- Property tests on the editor extension: for any Markdown text, opening it in the editor and reading the document back returns the same string, and decorating never changes it (partial-rule item 8).
- A fixture table in `fixtures/dialect/` pairs each rendered form with the expected decoration classes: headings (ATX and setext), bold, italic, bold italic, strikethrough, inline code, underline, block quote, fenced code, lists (bullet glyph off the cursor line, numbers as written, hanging indent), scene break, external link, bare URL, reference link, backslash escape, hard break.
- Partial rule: `**bold ^[note]**` renders bold with `^[note]` as characters; `%%a **bold** note%%` shows every character; an unclosed `%%` is plain text; moving the cursor changes which markers hide and never the height of another line (a layout test measures every other line's top before and after).
- Kept-form source style and the hover hint 'Kept as written. Lazuli does not render this yet.' on a kept span, never on frontmatter.
- Light and dark screenshots with Playwright WebKit compare to the approved mock `.plan/maps/alpha-planning/assets/014-live-preview-mock.html` within a tolerance you record in the test.

## Done when

- [ ] The Lezer-based parse tree (one grammar file, later tickets extend it) and the decorations for the forms above exist.
- [ ] Frontmatter collapses to the Properties pill; clicking it or moving the cursor into it shows the YAML as source.
- [ ] The editor look follows the approved live preview mock in both themes.
- [ ] **Done test:** a 10k-word fixture chapter with every form opens in the built app in under 100 ms of render work after load, scrolls without dropped frames on the software renderer, and the byte-identity property test passes.

## Handoff

Branch `t3/ui-live-preview-marks-b` (pushed, base 03be1f4; the old branch name is held by another worktree). Audit round 0, no council yet, no PR yet. Second handoff of this ticket (not too big: slices 5 and 6 fit one thread).

Screens done and approved (choices are in design-system/components.md). Do not redo.

Done (commits after 03be1f4): `apps/desktop/src/livePreview/` now has `decorations.ts` (`planDecorations(state, ranges)` returns plain `Piece`s, `buildDecorations`, ViewPlugin, `keptHint` hoverTooltip), `frontmatter.ts` (StateField: Properties pill, click moves the cursor in, open when a head is in (0, end]), `livePreview.css` (all classes `lp-*`), tests `blocks`, `inline`, `kept`, `frontmatter`, `layout`. 49 livePreview tests pass on Chromium; the full desktop suite has 133 passing. Hidden markers are `.lp-hide { font-size: 0 }` marks, never replace decorations: a replace adds CodeMirror's widget buffer and moved line tops by 2px (the layout test caught it). `planOf(text, cursor)` in testing.ts prints the plan as strings.

Left, in order (commit and push each):
1. Fixture table `fixtures/dialect/` (new dir; form to expected decoration classes, one JSON or TS table) plus a test that runs every row through `planOf`. Forms: ATX and setext headings, bold, italic, bold italic, strike, inline code, underline, quote, fenced code, lists, scene break, external link, bare URL, reference link, escape, hard break. Add a byte-identity property test with the full extension mounted in an EditorView (random text from `randomMarkdown`, doc unchanged after mount and after cursor moves).
2. Screenshots light and dark vs the mock `.plan/maps/alpha-planning/assets/014-live-preview-mock.html` (grep only, never read whole). Chromium here; record the tolerance in the test; WebKit gates only on Ubuntu CI. Check heading sizes, chip, panel, quote rule. Ticket 022: any selection range touches an element, so search matches inside hidden markers reveal source already.
3. Perf: a 10k-word fixture under 100 ms render work (loose bound, settled state, no timing flake). One bounded built-app attempt (~25 calls) on isolated KWin per the global CLAUDE.md and `.plan/maps/alpha-build/assets/014-ipc-document-and-events-report.md`; if it cannot be driven, narrow the Done test to Vitest and Playwright proof and surface a task blocked by 028.
4. `LAZULI_BROWSER=chromium bun run ci` locally, council audit (single-mode Claude), decision report to `.plan/maps/alpha-build/assets/018-ui-live-preview-marks-report.md`, PR against `wayfinder/alpha-build-master` with link_pull_requests, resolve under `## Answer`, remove this section, timing close, report DONE with the Decisions line.

Known gaps to cover or surface: missing-Document link style (needs the document list); `<mark>` is kept, not a highlight; the highlight emoji stays visible; no `flush_request` handler (026 owns it). Tests: `LAZULI_BROWSER=chromium bunx vitest run src/livePreview` from apps/desktop. Read first: decorations.ts, testing.ts.
