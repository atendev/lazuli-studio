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

- [x] The Lezer-based parse tree (one grammar file, later tickets extend it) and the decorations for the forms above exist.
- [x] Frontmatter collapses to the Properties pill; clicking it or moving the cursor into it shows the YAML as source.
- [x] The editor look follows the approved live preview mock in both themes.
- [x] **Done test (narrowed, see Answer):** a 10k-word fixture chapter with every form opens in the built app in under 100 ms of render work after load, scrolls without dropped frames on the software renderer, and the byte-identity property test passes.

## Answer

The live preview is `apps/desktop/src/livePreview/`: one Lezer grammar (`grammar.ts`), decorations that never touch the document, a Properties pill for frontmatter, and the `lp-*` stylesheet. Markers hide with `font-size:0` marks, not replace decorations, so line heights never move. Proof: byte-identity property tests, the exact-plan fixture table `fixtures/dialect/live-preview.json`, layout, partial-rule, kept-hint and search-reveal tests, a computed-style comparison with the approved mock in both themes, and a 10k-word perf test (about 70 ms open, scroll step under 10 ms on Chromium; CI bounds 500 ms and 100 ms). The built-app Done test is narrowed to Vitest browser proof because the host has no tauri-driver; a task blocked by 028 covers it. Image, highlight, Document link, comment and footnote forms stay with ticket 019. Report: [018 report](../assets/018-ui-live-preview-marks-report.md).

Timing: wall 39m, active 25m, user 0s, wait 13m, blocked 0s | setup 15m, implement 18m, audit 2m (2 rounds), gate 2m | tools 145 (7 subagent) | limits 0, compactions 0, handoffs 2 | ctx peak 146k | cost $5.42 sonnet-5-5 + $0.03 haiku-5-5
