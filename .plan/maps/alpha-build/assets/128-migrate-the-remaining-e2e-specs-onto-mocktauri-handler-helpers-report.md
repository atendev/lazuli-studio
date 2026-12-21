# Decision report: migrate the remaining e2e specs onto mockTauri handler helpers

| Question | Options | Choice | Made by |
| --- | --- | --- | --- |
| How do specs give answers that need arguments or state? | Extend the answer table; a page-side `window.__handlers` | `window.__handlers`, which wins over `mockTauri`'s table | implementer |
| Specs overwrote `window.__handlers`, and Playwright defines no init script order | Spread on every side; pass handlers as a `mockDocuments` argument | Spread on every side, no signature change | main thread, after both seats raised it in round 1 |
| Should `mockTauri` default `window_project` to null? | Add it; decline | Declined: with it, 6 specs in `app.spec.ts` fail | main thread |
| `mockTauri` records every command, so `binder-mock.ts` filters `calls` by regex | Change the recorder; decline | Declined: every reader filters by command name | main thread |

Checks: `bun run tsc` and `bunx biome check tests/e2e` clean, `LAZULI_BROWSER=chromium bun run test:e2e` 62 passed.

Gates skipped in auto mode: the step 5 commit question. Council seats: Claude and Gemini (GPT skipped, Copilot credits 17).

Audit: APPROVE in round 2 (Claude 9, Gemini 9). No minor problems are open beyond the two declined above.
