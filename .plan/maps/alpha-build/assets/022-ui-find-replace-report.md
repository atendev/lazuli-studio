# 022 UI find and replace: decision report

Audit: single-mode Claude seat. Round 1 DISAPPROVE 6, round 2 APPROVE 8, 2 minor problems declined. Gemini and GPT skipped (out of quota). Run by an implementer thread after one handoff (the first thread used 0 audit rounds).

## Decisions

| # | Question | Options | Choice | By | Verdict |
|---|---|---|---|---|---|
| 1 | Find bar layout | A, B, C in `022-screens-mock.html` | B: floating card, replace row under a chevron | User | Approved before build |
| 2 | Empty result | Plain text, or danger styling | "No matches" with a danger border on the find field | User | Approved before build |
| 3 | Search engine | Own search code, or `@codemirror/search` with a custom panel | `@codemirror/search@6.5.11` owns query state, match highlight, next, previous, replace, replace all. Lazuli draws the card (`findPanel.ts`) and themes it (`findTheme.ts`) | Implementer | Kept |
| 4 | Query type | Regex or literal | Literal only. v0.1.0 scope lists match case, not regex | Implementer | Kept |
| 5 | Count label | Always exact, or capped | Counts up to 1000, then "1000+ matches" | Implementer | Kept |
| 6 | Card covers the match | Ignore, or move the text | `clearOfCard` scrolls the match out from under the card, and lifts the text with a top padding when the Document is too short to scroll. The lift is removed when the card closes | Implementer | Kept |
| 7 | Replace state | Per window, or per editor state | Query and replace row state live per `EditorState`, so each Document keeps its own | Implementer | Kept |
| 8 | Done test modifier key | Hardcode `Control`, or the platform key | `ControlOrMeta` | Council seat, implementer fixed | Fixed in round 1 (blocking), approved round 2 |
| 9 | Menu events tested | Direct `openFind` call only, or the event path | Added a `ProjectWindow` test that emits `menu-chosen` find then replace | Council seat, implementer fixed | Fixed |
| 10 | Light and dark evidence | Token use only, or computed styles | Vitest test sets `data-theme` light and dark and compares computed colours of the card | Council seat, implementer fixed | Fixed |
| 11 | Lift padding only grows | Recompute, or keep | Kept. It is derived from live coordinates after the earlier lift, so it grows only while a match is still under the card, and is bounded by the card height plus 8px. It is cleared on close | Implementer | Rebutted, seat dropped it |
| 12 | Theme test reads the `.cm-panels-top` wrapper, not an inner element | Read an inner element, or keep | Kept. The wrapper is the card surface (background, border, shadow are set on it) | Implementer | Minor, declined |
| 13 | Playwright spec not run by the seat | Run it | Run locally in full CI (17 pass) | Implementer | Minor, answered with evidence |

## Done-test proof

- Playwright `tests/e2e/find.spec.ts`: finds "lantern" (1 of 3), replaces all with "beacon", the `document_save` call holds the replaced text, Escape closes the card and returns focus to the editor, and one undo restores the original text.
- Vitest browser (`findPanel.test.tsx`, 12 tests; `ProjectWindow.test.tsx`, 1 added): selection becomes the query, next and previous wrap, match case, replace and replace all are single undo steps, Escape closes and refocuses, the menu events open the same card, a replace marks the Document edited and auto-save follows, light and dark differ.
- Local CI (`LAZULI_BROWSER=chromium bun run ci`): biome, tsc, 395 Rust, 107 Vitest, 17 Playwright all pass. WebKit and remote CI were not run.

## What ticket 018 (live preview) has to keep true

- Search runs on the document text (`SearchQuery.getCursor(state)`), so matches inside hidden markers are found. Live preview must not move search onto the rendered text.
- When the selection touches a match inside hidden markers, 018 must reveal that source. The find card selects the match with a normal selection (`userEvent: "select.search"`), which is what 018's reveal rule should key on.
- The Vitest case for "matches inside hidden markers reveal the source" cannot be written until 018 exists. 018 owns it.
- Also: Escape in focus mode (ticket 025) can clash with the card's Escape. The card's keymap only handles Escape while the card is open.

## Flake risk

The first Vitest run in the previous thread showed one cold-start failure in each of 7 files, and each passed on rerun. Not reproduced here. A fresh `bun install` followed by the first `bun run ci` passed 107 of 107 on the first try, and the two new-test failures in this thread were real bugs, not flakes. The likely cause was Vite's dependency optimizer reloading the browser page after discovering the new `@codemirror/search` dependency on the first run. Real flake risk on CI is low, but it cannot be ruled out for the Windows and macOS legs, which could not be run. If it appears there, add `@codemirror/search` to `optimizeDeps.include` in the Vitest config.

## Surfaced

None.
