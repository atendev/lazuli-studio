---
type: task
blocked_by: []
assets: ["105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support-report.md"]
claimed_by: wfm-alpha-build-master-1797990566
---

## Question

Can `focus.spec` merge with `focusPage.spec`, and `saveFailed.spec` with `savefailedPage.spec`?

## What is known

- Surfaced by [105](./105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support.md), which shared only the setup code that was identical. 105 kept the pairs apart. It needs the same Playwright host.

## Done when

- [ ] Each pair is one spec and the Playwright specs pass.

Timing: wall 1m, active 1m, user 0s, wait 0s, blocked 0s | setup 51s, audit 30s (1 round) | tools 14 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 89k | cost $0.67 sonnet-5-5

## Resolution

Each pair is one spec: `focus.spec.ts` (3 tests) and `saveFailed.spec.ts` (6 tests). The `*Page.spec.ts` files are gone. 10 Playwright tests pass on Chromium (WebKit is not installed here, so it first runs on CI). Report: [129 report](../assets/129-merge-the-focus-and-save-failed-spec-pairs-report.md).
