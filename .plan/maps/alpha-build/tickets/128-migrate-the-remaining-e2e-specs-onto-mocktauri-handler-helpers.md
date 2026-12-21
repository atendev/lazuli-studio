---
type: task
blocked_by: []
assets: ["105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support-report.md"]
claimed_by: wfm-alpha-build-master-1797833313
claimed_at: 2026-12-21T06:09:13Z
---

## Question

Can the remaining e2e specs use the shared `mockTauri` handler helpers instead of their own `addInitScript` handler tables?

## What is known

- Surfaced by [105](./105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support.md), which shared only the setup code that was identical. It needs a host where Playwright runs, because the edited specs must be run.

## Done when

- [ ] The remaining specs use the helpers, and the Playwright specs pass on a host that can run them.

## Handoff

Branch `t3/migrate-e2e-specs-mocktauri-helpers`, code at `d28fb48` (not pushed).

Done: every remaining spec uses `mockTauri` in `apps/desktop/tests/e2e/mock.ts` (function answers go in `window.__handlers`). Deslop done. 62/62 pass with `LAZULI_BROWSER=chromium bun run test:e2e` (run `bun install` first in a fresh worktree); `bun run tsc` and `bunx biome check tests/e2e` clean.

Audit: round 1 done, auto two-seat (GPT skipped, Copilot credits 17). claude APPROVE 8, gemini APPROVE 8, no blocking.

Left, in order:
1. Both seats raised: `mockDocuments` and spec scripts assign `window.__handlers` outright, so a spec layering handlers on top would drop the others (`mock.ts`, mockDocuments). Two seats raised it, so fix or rebut it, then round 2 with both seats. Init script order is undefined in Playwright, so merge on every side or accept handlers as a `mockDocuments` argument.
2. Minor, one seat each. Gemini: no `window_project: null` default in `mockTauri` (cheap to add). Claude: `mockTauri` now records every command, so `binder-mock.ts` `calls` relies on its `item_|trash_` regex; recommend declining, all readers filter.
3. Decision report to `assets/128-migrate-the-remaining-e2e-specs-onto-mocktauri-handler-helpers-report.md`, timing close, `## Answer`, delete this section, commit with `[skip ci]`, push, PR against `wayfinder/alpha-build-master` if the repo uses PRs.

Read first: `mock.ts`, `flows.spec.ts`.
