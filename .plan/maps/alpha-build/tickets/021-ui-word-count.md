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

- [x] The status bar left side shows the Document word count, live.
- [x] The fixtures are ready for the core counter that arrives later (a parity test is added then).
- [x] **Done test:** every fixture passes, and the status bar count on the 10k-word generated chapter matches an independent count within the rules.

## Answer

The word counter runs on the editor's parse tree (`apps/desktop/src/wordCount.ts`, cached per `Text`) and the status bar's left side shows the Document count live. It recounts the whole Document on each edit (about 2 ms on the 10k-word chapter) instead of counting changed ranges. The rules are in `fixtures/word-count/README.md`: a mark that is cut out joins its neighbours except footnote marks, images count nothing, entities are not decoded, each CJK ideograph or kana is one word, and a hyphen, apostrophe or number point inside a word keeps it as one. The 17 fixtures carry hand-counted totals in their file names and wait for the core counter's parity test.

Proof: every fixture passes, the 10k-word chapter matches a hand-counted builder, typing stays under budget (median 2.3 ms, slowest 4.1 ms), and 283 Vitest tests pass on Chromium (WebKit cannot run on this host). The built-app status bar check is surfaced. Audit: Claude seat only (single-mode), round 3 APPROVE 8. Report: `assets/021-ui-word-count-report.md`.

Timing: wall 10m, active 9m, user 0s, wait 0s, blocked 0s | implement 5m, audit 2m (2 rounds), fix 51s | tools 52 (7 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 153k | cost $2.15 sonnet-5-5 + $0.03 haiku-5-5
