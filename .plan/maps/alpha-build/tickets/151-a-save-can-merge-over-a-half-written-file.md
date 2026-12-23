---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1798042687
claimed_at: 2026-12-23T16:18:40Z
---

## Question

Can a save from a dirty editor merge against a file another program has only half written, and should it?

## What is known

- Surfaced by [ticket 143](143-outside-edit-test-sees-an-empty-document-first.md). An empty read is now held for 1 s, but a partial (not empty) read is reported as before.
- Most programs write a text file in one call.
