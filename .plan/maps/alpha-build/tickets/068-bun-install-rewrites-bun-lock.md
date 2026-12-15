---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797324015
claimed_at: 2026-12-15T08:40:40Z
---

## Question

`bun install` rewrites `bun.lock`, changing the desktop app's version from 0.0.0 to 0.1.0. Commit the current lockfile so a fresh install leaves the tree clean.

## What is known

- Found by [Mozc Ctrl+Backspace in text fields](067-mozc-ctrl-backspace-in-text-fields.md), which reverted the change as out of scope.

## Done when

- [x] `bun install` on a clean checkout changes no tracked file.

## Answer

The lockfile was stale: `apps/desktop/package.json` has been 0.1.0 since the release prepare commit, but `bun.lock` still said 0.0.0. `bun.lock` now says 0.1.0. A fresh clone of the branch followed by `bun install` (493 packages) leaves no tracked file changed, and `bun install --frozen-lockfile`, which `release.yml` uses in three jobs, passes.

Audit: APPROVE in round 1 ([report](../assets/068-bun-install-rewrites-bun-lock-report.md)). Two seats (Claude 8, Gemini 9); GPT skipped for quota.

Timing: wall 2m, active 1m, user 0s, wait 25s, blocked 0s | audit 1m (1 round) | tools 23 (1 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 86k | cost $0.65 sonnet-5-5 + $0.00 haiku-5-5
