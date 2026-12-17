# Decision report: action failed labels for Binder failures

- Where to carry the label: extend `guarded(guard, run, action?)` and `onFailure(error, action?)` (options: a per-API-method wrapper in ProjectWindow; a new event). Chose the extra argument; matches 088's `onFailure(error, action)`. Main thread.
- Label wording: fixed strings, no Item names (matches 088; names can be long). Main thread.
- Create/empty-trash from Binder menus also labelled, for consistency. Main thread.
- ProjectWindow edit: one line in the guard hook-up. Main thread.
- Audit: single-mode (Gemini and GPT out of quota), round 1, claude 8, APPROVE. Minor declined: tests assert onFailure label, not dialog title; ProjectWindow test covers it end to end and 088 tests cover the dialog title.
- Gates: tsc, biome ci (9 existing warnings) pass; vitest 738/739, only the known findPanel flake failed (twice). No WebKit, Playwright or smoke. No light/dark screenshot taken (copy and wiring change).
