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

## Handoff

Branch `t3/ui-word-count`. Tag `wfm-alpha-build-021-1796956780`. Context limit hit after audit round 3 (council: single mode, claude haiku seat only; gemini and gpt skipped for quota).

**Done and APPROVED (round 3: APPROVE 8).** Counter `apps/desktop/src/wordCount.ts` (visibleText + countVisibleWords + `countWords(state)` cached per Text), wired in `editorController.ts` (placeholder removed), tests `wordCount.test.ts`, helper `wordCountTesting.ts` (hand-counted 10k chapter builder), two status-bar tests at the end of `ProjectWindow.test.tsx`, 17 fixtures plus README rules in `fixtures/word-count/`, one line in `fixtures/README.md`. 283 Vitest pass on Chromium (WebKit cannot run on this host); biome and tsc clean. Typing test: median 2.3 ms, slowest 4.1 ms; asserts p90 < 5 ms and slowest < 16.7 ms.

**Audit ledger.** R1 DISAPPROVE 6, R2 DISAPPROVE 6, R3 APPROVE 8. Fixed: typing budget tightened (blocking, twice), false JSDoc, per-edit count asserts, null-tree fallback. Rebutted: html fixture unverified (passes), removed export (grep and tsc clean), status bar not in evidence (ProjectWindow tests), "independent count" (builder uses hand-counted constants). Declined minor: single-sample max can flake on CI (4x margin, deliberate), builder agreement shown only on 7 forms (the 10k test checks the whole mix).

**Left, in order.**
1. Write `.plan/maps/alpha-build/assets/021-ui-word-count-report.md` (decisions: counting rules in `fixtures/word-count/README.md`; counts in file names; cached per Text; whole-doc recount ~2 ms instead of changed-range counting; footnote marks leave a gap, other marks join; images count nothing; entities not decoded).
2. Add `## Answer` to this ticket, delete this Handoff section, run the Timing close (`wf-time.py close --slug alpha-build --ticket 021 ...`), commit all (no co-author line other than the harness one), push without force, open a PR against `wayfinder/alpha-build-master` and link it.
3. Return DONE. Surface: built-app status bar check (ticket 038 or similar), core counter parity test later (already in map's Not yet specified).

Files to read first: `apps/desktop/src/wordCount.ts`, `fixtures/word-count/README.md`.
