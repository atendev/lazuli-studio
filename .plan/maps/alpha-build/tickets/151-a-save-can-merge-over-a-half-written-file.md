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

## Answer

It could, and it should not. A partial file merged cleanly over a dirty editor's edit, the merge replaced the file by rename, and the rest of both texts was lost with no snapshot.

- `document_save` now returns Conflict when the editor has changes and the file on disk may be half written: it is empty or has lost the base's end. Rules: `docs/core-architecture.md`, "Detecting them".
- Excluded: waiting for the file to settle (a writer can pause longer), and holding partial reads in the watcher.
- Limit: a half written append, or a cut inside a rewritten last line, still passes.

Report: [decision report](../assets/151-a-save-can-merge-over-a-half-written-file-report.md).

Timing: wall 7h10m, active 14m, user 6h55m, wait 0s, blocked 0s | setup 7h03m, audit 6m (1 round) | tools 31 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 143k | cost $1.29 sonnet-5-6 + $0.31 opus-5-5
