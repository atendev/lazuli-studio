# 092 decision report

Ticket: Fonts: bundle Inter and Literata and add @font-face. Type: task. Child of wayfinder-master. Gates used: the runner's own. Skipped: user commit question (master's standing instruction), CI (billing error, none runs), PR.

| # | Question | Options | Choice | Made by |
|---|---|---|---|---|
| 1 | Where do the face values live? | keep in `[data-proposal="078"]`; move font values only to `:root` | Moved the three stacks into `:root` (`design-system/tokens.css`) and removed them from the 078 block; other 078 values stay for their tickets | implementer (per master brief) |
| 2 | How are the faces loaded? | `@font-face` by hand; `@fontsource-variable` CSS imports | New `src/fonts.css` imports the packages' `wght.css`, `opsz.css`, `opsz-italic.css` (versions pinned as in 078); Vite emits 26 hashed woff2 files (1.1 MB) into `dist/assets` | implementer |
| 3 | Preload the Latin uprights? | static `<link>` in index.html; `?url` imports plus runtime links; none | Static hrefs are not rewritten by Vite (checked in a build), so `src/fonts.ts` `preloadLatinFonts()` adds the links from `?url` imports; called from `main.tsx` before render | claude seat round 1 (blocking) and gemini seat round 1 (blocking); fixed |
| 4 | Fidelity test compares first family to the design mock | change mock; strip " Variable" in the test | Stripped the suffix in `mockFidelity.test.ts` | implementer |
| 5 | Tests | | `fonts.test.ts`: 4 faces register and load, preload links, light and dark theme resolve to bundled faces | gemini seat round 1 (blocking, light/dark) |

## Audit

Two seats (gpt skipped: Copilot credits 18, under 20). Round 1: claude 6 DISAPPROVE, gemini 7 DISAPPROVE (both blocking on the dropped preload; gemini also on light/dark). Round 2: claude 8 APPROVE, gemini 8 APPROVE. Fixed after round 2: the theme test now loads the faces itself.

Declined minor: preload added at runtime, not statically, and not idempotent (index.html cannot reference package files; called once); no try/finally in the test cleanup (test-only, single owner); gemini could not read typography.md (its sandbox, not a defect).

## Not verified on this host

- Built app (deb, AppImage): not built. CSP is `null`, `frontendDist` is `../dist`, and `bundle.resources` is not set, so the woff2 files travel with the frontend assets in both packages. Not run.
- WebKit, Playwright and the smoke suite do not run here. `woff2-variations` needs Safari 15 or later (the build target).
- Light and dark: `mockFidelity.test.ts` (both themes) and the new theme test pass on Chromium. Fonts do not change per theme.
- JetBrains Mono emits 5 of the 6 script files typography.md lists; the total is 26 files, not 27.
