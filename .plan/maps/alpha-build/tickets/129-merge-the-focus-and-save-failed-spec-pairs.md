---
type: task
blocked_by: []
assets: ["105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support-report.md"]
---

## Question

Can `focus.spec` merge with `focusPage.spec`, and `saveFailed.spec` with `savefailedPage.spec`?

## What is known

- Surfaced by [105](./105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support.md), which shared only the setup code that was identical. 105 kept the pairs apart. It needs the same Playwright host.

## Done when

- [ ] Each pair is one spec and the Playwright specs pass.
