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

Branch `t3/ui-live-preview-marks`, pushed. Slice 1 commit 6bece6c. Audit round 0 (no council yet). No PR yet.

Screens answered 2026-12-10 (headings B: 600, H1 1.8em, H2 1.45em, H3 1.2em; code A: chip and panel; YAML A: source panel). The needed-screens row is `done` and the choices are in design-system/components.md. Mock: https://claude.ai/artifact/PuqrncCqtcjP5AJ9uGMCNQ

Done (slice 1): `apps/desktop/src/livePreview/` has `grammar.ts` (one Lezer grammar: @lezer/markdown with GFM, Frontmatter via a per-parse WeakMap in `wrap`, Highlight, Underline, Annotation (closed pair only), Footnote), `index.ts` (`livePreview()` returns the language only), `testing.ts`, `grammar.test.ts`, `identity.test.ts` (seeded property tests). editorController has one added line, `...livePreview(),`. 10 tests pass on Chromium.

Left, in order (commit and push each slice):
1. Decorations ViewPlugin (new file, visible ranges only, touch = selection intersects node inclusive; line marks reveal per line): headings ATX and setext (line class, hide `# ` off line; setext underline stays visible), block quote (3px rule, 14px inset, hide `>`), fenced code panel (fence lines keep full height with text hidden off cursor, so no other line moves), lists (bullet widget 1.4em, numbers as written, hanging indent by depth), scene break (widget `***` centred, letter-spacing 0.9em). Skip Table, Image, kept subtrees.
2. Inline: bold, italic, strike, underline, inline code chip, links (inline link with URL = rendered, no URL or label = plain; scheme URL = external underline, else doc link colour), bare URL and `<url>`, reference link, backslash escape, hard break class.
3. Partial rule and kept style: Annotation and Footnote as kept spans (mono marks at 0.84em tertiary, words secondary), hoverTooltip "Kept as written. Lazuli does not render this yet." (never on frontmatter), HTML, comments and indented code also kept. Kept inside bold stays source.
4. Frontmatter: StateField with block replace widget "Properties" pill; cursor head in (0, end] or click shows YAML as a source panel (hover fill, mono 0.82em secondary).
5. Fixtures `fixtures/dialect/` (table of form to expected classes) + tests, layout test (every other line's top before and after a cursor move), screenshots light and dark vs mock `.plan/maps/alpha-planning/assets/014-live-preview-mock.html` (record tolerance; Chromium here, WebKit on Ubuntu CI), CSS in new `livePreview.css` using tokens. Perf: 10k-word fixture render under 100 ms; one bounded built-app attempt on isolated KWin, else narrow the Done test and surface a task blocked by 028.
6. Council audit (single-mode Claude), decision report to assets/018-ui-live-preview-marks-report.md, PR against wayfinder/alpha-build-master with link_pull_requests, resolve ticket under `## Answer`, timing close.

Do not add a `flush_request` handler (026 owns it). Run tests as `LAZULI_BROWSER=chromium bunx vitest run src/livePreview` from apps/desktop; do not pkill by pattern. Read first: grammar.ts, testing.ts, design-system/components.md "Live preview, v0.1.0", docs/markdown-dialect.md lines 61-122.
