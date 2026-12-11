# 021 UI word count: decision report

Council: Claude seat only (single-mode, haiku). Gemini and GPT were out of quota.

## What is built
`apps/desktop/src/wordCount.ts` counts words on the editor's parse tree: `visibleText` cuts out what the reader does not see, `countVisibleWords` counts what is left, and `countWords(state)` caches the count per `Text`. `editorController.ts` shows it in the status bar's left side and the placeholder is gone. `fixtures/word-count/` holds 17 hand-counted Markdown files (count in the file name) and a README with the rules, ready for the core counter's parity test. Tests: `wordCount.test.ts` (every fixture, the 10k-word chapter against a hand-counted builder, a typing test), two status-bar tests in `ProjectWindow.test.tsx`. 283 Vitest pass on Chromium (WebKit cannot run on this host); biome and tsc clean. Typing on the 10k-word chapter: median 2.3 ms, slowest 4.1 ms; the test asserts p90 under 5 ms and slowest under 16.7 ms.

## Decisions
| # | Question | Choice | Who |
|---|---|---|---|
| 1 | Where the counting rules live | `fixtures/word-count/README.md`, shared with the core counter later | Implementer |
| 2 | Where the expected count lives | In the file name, `<case>.<count>.md`; counts written by hand, never produced by a counter | Implementer |
| 3 | Changed-range counting or whole-document recount | Whole-document recount, cached per `Text` (about 2 ms on 10k words, inside the 5 ms budget) | Implementer |
| 4 | Marks that are cut out | Footnote marks leave a gap; other marks join their neighbours (`foo**bar**baz` is one word) | Implementer |
| 5 | Images and embeds | Count nothing, not even alt text | Implementer |
| 6 | Entities | Not decoded; `&amp;` counts as the letters it is written with | Implementer |
| 7 | What a word is | A run of letters, digits and combining marks; apostrophe or hyphen between letters and a point or comma between digits join; dashes and underscores split | Implementer |
| 8 | CJK | Each Han, Hiragana and Katakana character is one word; Hangul and other scripts follow the run rule | Implementer |
| 9 | Typing budget | Asserts p90 under 5 ms and slowest under 16.7 ms (one frame) | Council seat (round 1 and 2) |
| 10 | Independent count for the 10k chapter | Builder uses hand-counted constants per form, not the counter | Implementer |

## Audit
Round 1: DISAPPROVE 6. Round 2: DISAPPROVE 6. Round 3: APPROVE 8 (Claude seat).
Fixed: typing budget tightened (blocking, twice), false JSDoc, per-edit count asserts, null-tree fallback.
Rebutted: html fixture unverified (it passes), removed export (grep and tsc clean), status bar not in evidence (the `ProjectWindow` tests cover it), "independent count" (the builder uses hand-counted constants).
Minor, declined: a single-sample max can flake on CI (4x margin, deliberate); builder agreement is shown on 7 forms only (the 10k test checks the whole mix).

## Gates
tsc and biome clean; 283 Vitest pass on Chromium. WebKit not run on this host. No CI run started (the master runs CI on the merged batch).

Surfaced: "Built-app word count check" (task, blocked by 038-built-app-editor-save-and-exit-check). The core counter's parity test stays in the map's Not yet specified.
