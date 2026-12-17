# 086 decision report

| Decision | Options | Choice | By |
| --- | --- | --- | --- |
| Where the logic lives | inline in Modal; new hook file | `useModalFocus.ts`, so 087/088 and 080 do not collide | implementer |
| Escape scope | dialog onKeyDown; document capture listener | document capture, topmost dialog only (stack of symbols) | implementer |
| Disabled-focus drop (F69) | aria-disabled in SaveFailedLayer; move focus to dialog container | container focus via MutationObserver on `disabled`, so every dialog benefits and no per-dialog change | implementer |
| Visible-element test for Tab stops | offsetParent; getClientRects | getClientRects (claude seat: offsetParent drops position:fixed) | council, fixed |
| Initial focus fallback | none; root.focus() if focus did not enter | fallback added (gemini seat) | council, fixed |
| Escape during IME composition | ignore; guard isComposing | guarded (gemini seat) | council, fixed |

Audit: round 1, APPROVE. claude 8, gemini 8, gpt skipped (Copilot credits 18). Seats came in under two-seat auto mode.
Declined minors (3): portal children inside a Modal pulled back by the focus trap (no dialog uses portals); opener.focus() on a lower stacked modal unmounting (no stacked dialogs exist); Tab test on close paths other than Escape (the opener-return path is the same cleanup).
Added a test for Tab with no focusable child (claude seat).
Gates: cargo fmt, clippy, 446 Rust tests, bun test scripts 28, contrast 78 pairs, tsc, biome ci (8 known warnings), vitest 660 in Chromium. `findPanel.test.tsx` "a match at the end of a long Document scrolls clear" failed once in 3 reruns and passed twice; it is unrelated to this diff and looks like load flake (two other agents on the host). WebKit, Playwright and smoke do not run here.
