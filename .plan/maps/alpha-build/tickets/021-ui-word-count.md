---
type: task
blocked_by: ["019"]
assets: []
claimed_by: wfm-alpha-build-master-1796956780
claimed_at: 2026-12-11T02:40:22Z
---

## Question

Build the word counter on the editor's parse tree and show it in the status bar.

## Decisions used

- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Word count (skips frontmatter, Markdown marks, link targets, `%%…%%` note text; counts display text and inline footnote text).
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Word count (the UI counts live; shared `fixtures/word-count/` set with expected counts).

## Tests

- Fixture set `fixtures/word-count/`: each Markdown file has the expected count in its name or a sidecar file. Cases: frontmatter, headings, bold, `[[Name|shown text]]` counts shown text, `[text](url)` counts text, `%%note%%` skipped, `==anchor==%%note%%` counts the anchor only, `^[inline]` counts, code, tables as source, emoji, CJK and hyphenated words (decide the rule, record it in the fixture README).
- A test runs every fixture through the counter; a typing test shows the count updating on each edit without dropping a frame on the 10k-word chapter (counts the changed ranges, or measures under 5 ms).

## Done when

- [ ] The status bar left side shows the Document word count, live.
- [ ] The fixtures are ready for the core counter that arrives later (a parity test is added then).
- [ ] **Done test:** every fixture passes, and the status bar count on the 10k-word generated chapter matches an independent count within the rules.
