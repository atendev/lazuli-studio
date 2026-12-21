---
type: task
blocked_by: []
assets: ["105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support-report.md"]
claimed_by: wfm-alpha-build-master-1797833313
claimed_at: 2026-12-21T06:09:13Z
---

## Question

Can `ci.yml` and `release.yml` share one `tauri-driver` install step?

## What is known

- Surfaced by [105](./105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support.md), which shared only the setup code that was identical. It needs working GitHub CI (the billing error blocks every run) to prove the change.

## Done when

- [ ] One shared step is used by both workflows and a CI run passes.
