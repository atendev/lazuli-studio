# Ticket 085 decision report: focus mode way out, state sync, one reflow, footer cue

Audit: single-mode (Claude seat only; Gemini and GPT out of quota). Round 1 DISAPPROVE 7, round 2 APPROVE 8. One minor problem declined.

| Question | Options | Choice | By |
|---|---|---|---|
| Where does the mouse way out live? | Real title bar revealed; new overlay | New `FocusReveal` overlay (name + Leave focus mode), fixed, no layout change, also works on macOS | implementer |
| Reveal timing | literal values; tokens | Tokens `--lz-focus-reveal-zone` 8px, `-delay` 120ms, `-hide-delay` 600ms, read at run time; keys never reveal | design group 6 |
| How to avoid the double reflow (F46) | animate chrome; fixed measure; pin column | Pin `.cm-content` width (`--lz-column-pin`, `data-pin`) from request until window still 250ms (cap 1500ms), so text wraps once at release. Snap kept (F80) | implementer |
| State sync (F48) | poll; Tauri onResized + isFullscreen | onResized + isFullscreen; leaves only after full screen was seen once, and never while a request is in flight (round 1 fix: `busy` ref, both directions) | implementer, council |
| Footer cue (F49a) | show all non-saved states; problems only | failed and conflict (text, danger/warning colour) plus link note. Pending states not shown, to keep focus mode quiet | implementer |
| Tokens (F49b, F72) | keep scoped | Moved group 6 into `:root`; `--lz-duration-hint` = slow, so reduced motion zeroes it; hint fades in with `@starting-style` (F49c) | design group 6 |
| IME Esc (F49d) | - | Ignore Esc when `isComposing` or keyCode 229 | implementer |
| F49e word count | change | Left as is (fine per finding) | implementer |

Declined minor: silent `.catch` on Tauri window calls; it mirrors TitleBar `onWindow` (no Tauri window in tests or a plain browser).

Not verified: real OS full screen, F48 on Plasma, and WebKit (no Tauri shell, Playwright or WebKit on this host). Light and dark were checked by Chromium screenshots of the reveal bar in vitest; the footer cue is covered by a test, not a screenshot. Mocked Playwright specs were not added (cannot run here).

Gates run: tsc, biome ci (only ticket 106 noDescendingSpecificity warnings), vitest 745 pass, bun test scripts, contrast.ts. No Rust changes, so cargo gates skipped.
