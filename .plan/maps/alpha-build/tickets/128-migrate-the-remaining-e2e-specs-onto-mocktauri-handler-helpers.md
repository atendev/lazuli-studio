---
type: task
blocked_by: []
assets: ["105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support-report.md", "128-migrate-the-remaining-e2e-specs-onto-mocktauri-handler-helpers-report.md"]
claimed_by: wfm-alpha-build-master-1797833313
claimed_at: 2026-12-21T06:09:13Z
---

## Question

Can the remaining e2e specs use the shared `mockTauri` handler helpers instead of their own `addInitScript` handler tables?

## What is known

- Surfaced by [105](./105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support.md), which shared only the setup code that was identical. It needs a host where Playwright runs, because the edited specs must be run.

## Done when

- [x] The remaining specs use the helpers, and the Playwright specs pass on a host that can run them.

## Answer

Yes. Every remaining spec uses `mockTauri` from `apps/desktop/tests/e2e/mock.ts`. Answers that need arguments or state go in `window.__handlers`, and each script spreads the handlers already there because init script order is undefined. A `window_project: null` default was left out, since 6 specs in `app.spec.ts` fail with it. 62 of 62 specs pass with `LAZULI_BROWSER=chromium`.

Timing: wall 8m, active 7m, user 0s, wait 45s, blocked 0s | setup 6m, audit 1m (2 rounds) | tools 54 (8 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 154k | cost $1.74 sonnet-5-5 + $0.48 opus-5-5
