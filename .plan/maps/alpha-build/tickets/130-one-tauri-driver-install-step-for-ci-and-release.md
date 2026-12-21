---
type: task
blocked_by: []
assets: ["105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support-report.md", "130-one-tauri-driver-install-step-for-ci-and-release-report.md"]
claimed_by: wfm-alpha-build-master-1797833313
claimed_at: 2026-12-21T06:09:13Z
---

## Question

Can `ci.yml` and `release.yml` share one `tauri-driver` install step?

## What is known

- Surfaced by [105](./105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support.md), which shared only the setup code that was identical. It needs working GitHub CI (the billing error blocks every run) to prove the change.

## Done when

- [ ] One shared step is used by both workflows and a CI run passes.

## Answer

Yes. The composite action `.github/actions/install-tauri-driver` holds the cache and install steps. `ci.yml` and both install-check jobs in `release.yml` use it. The version (2.2.0) and the cache key are unchanged.

A reusable workflow was excluded because it shares jobs, not steps. A script was excluded because it cannot call `actions/cache`.

The CI half of "Done when" is left unticked: the master's batch run proves `ci.yml`, and `release.yml` runs only on the next `v*` tag.

Timing: wall 2m, active 1m, user 0s, wait 40s, blocked 0s | implement 39s, audit 1m (1 round) | tools 27 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 97k | cost $0.66 sonnet-5-5 + $0.26 opus-5-5
