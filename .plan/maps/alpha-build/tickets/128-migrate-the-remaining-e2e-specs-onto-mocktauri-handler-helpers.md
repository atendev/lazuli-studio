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
