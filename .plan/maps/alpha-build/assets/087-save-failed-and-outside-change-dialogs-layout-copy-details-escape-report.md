# 087 decision report

Council: Claude-only (single mode). Gemini and GPT had no quota. Gemini gave round 1 DISAPPROVE 6 (two blockers, fixed, not re-checked by Gemini). Claude: round 1 APPROVE 8, round 2 APPROVE 8. Declined minors: Copy details swallows a clipboard failure; Keep editing looks clickable during Close anyway (no-op); round-2 minors on test-name width, fit check scope, outside Escape wiring (covered by the Vitest test).

| Decision | Options | Choice | By |
| --- | --- | --- | --- |
| F52 layout | wrap row; 440px; fold Save a copy | all three: drop `narrow`, `.btns` wraps, Save a copy… small button under text | implementer |
| F53 details | label raw error; keep friendly text | friendly line stays, new `detail` (Io message, kind or Error message) under "Details" with Copy details | implementer |
| F53 Show in folder | build now; skip | skipped, needs opener plugin and capability; surfaced as ticket | implementer |
| F54 Escape while working | keep disabled; allow | `dismiss()` works while Retry/copy runs, bumps epoch so stale results are dropped; blocked only during Close anyway (`leaving`) | implementer, Gemini blocker fixed |
| F55 Outside Escape | dismiss; hint | hint; a dismissed dialog would have no way to reopen | implementer |
| F56 copy | per finding | "Another program changed “name” …", buttons "Keep the other version" / "Keep mine", no `(kind)`; smoke, e2e specs and needed-screens row renamed | implementer |

Tests: Vitest +4 (details/copy, Escape while working, buttons inside frame, outside copy); Playwright specs added in `saveFailed.spec.ts` and `outside.spec.ts`, NOT run (no WebKit/Playwright on this host). Gates: tsc, biome (8 known warnings), vitest 686, contrast 78. Light/dark virtual-display check not done.
