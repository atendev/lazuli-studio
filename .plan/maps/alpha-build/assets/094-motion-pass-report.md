# 094 Motion pass: decision report

Council: single-mode (Claude seat only; Gemini and GPT out of quota). Repo gate used: wayfinder-runner (no repo workflow overrides). Commit gate skipped by the master's brief.

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Where do the group values live? | keep scoped `[data-proposal="078"]` or move to `:root` | Move `--lz-scale-enter`, `--lz-scrim` (light and both dark blocks) and the reduced-motion reset into the real blocks; scoped block keeps only dialog widths | implementer (078 approved) |
| F04/F74 dialog and scrim enter | keyframes, `@starting-style`, JS exit | `@starting-style` transitions: scrim opacity at fast, dialog opacity and scale(.96) at base, ease-out. Enter only, no exit, no pointer-events block | implementer |
| F06/F70 chevron | literal 0.12s vs tokens | `transform var(--lz-duration-fast) var(--lz-ease-out)` | implementer |
| F71/F86 Find chevron | token or remove | Already removed by earlier work (no transition in findTheme.ts); nothing to do | implementer |
| F73 reduced motion | catch-all rule or tokens | Tokens zero durations; `--lz-scale-enter` reset to 1. Catch-all not needed since no literals remain | implementer |
| F76 context menu | add fade | Already opacity-only via `@starting-style` (ticket 080); unchanged | implementer |
| F29 Binder rows | animate insert or leave static | Static (F77 wins). Chevron on tokens only. `scrollIntoView` skipped: the rename field's `autoFocus` already scrolls a new row into view | implementer |
| F81 save status | motion or colour | Colour only in the normal footer (danger for failed, warning for conflict); focus footer already had it | implementer |
| F82 link note | fade or accept pop | Fade: `data-leaving` at 3760ms, opacity over `--lz-duration-slow`, clear at 4000ms | implementer |

Tests: `src/motion.test.tsx` (7 vitest browser tests: dialog and scrim transitions and scrim colour, dark scrim token, pointer events stay auto, reduced motion durations and scale, chevron, link note fade, save status colours). Light and dark: dark scrim token tested in chromium; no virtual KWin run (CSS-only change, covered by computed-style tests).

Audit: round 1 DISAPPROVE 6 (claude). Problems 1 and 2 blocking were a misread of the diff (F06/F70/F73/F74 covered; focus-cue colours already existed). Minor declined: extra setState render (bails out), note colour edge (unreachable).

Not run on this host: WebKit, Playwright mocked e2e, smoke suite, Rust gates (no Rust changed).
