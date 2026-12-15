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

- [ ] `bun install` on a clean checkout changes no tracked file.
