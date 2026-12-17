---
type: task
blocked_by: []
assets: ["112-delete-and-put-back-keys-on-binder-trash-rows-report.md"]
claimed_by: wfm-alpha-build-master-1797504995
claimed_at: 2026-12-17T11:10:00Z
---

## Question

Can the core remove one Item from the Trash for good, so the Binder's Delete key on a Trash row removes only that row instead of opening Empty Trash?

## What is known

- Surfaced by [112](./112-delete-and-put-back-keys-on-binder-trash-rows.md): Delete on a Trash row opens the Empty Trash dialog and empties the whole Trash, because the core has no remove-one command.
- Backspace on a top-level Trash row puts it back; both keys are in `docs/v010-scope.md`. Check the scope table before adding a command or a menu item.

## Done when

- [x] A core command (with a CLI form and tests) removes one top-level Trash Item for good, journaled like Empty Trash.
- [x] Delete on a Trash row asks first, then removes only that row, with Vitest tests.

## Answer

Yes. `Project::trash_remove` moves one top-level Trash Item (with its notes and snapshots) to the system trash, prunes the tree and index and writes `binder.json`, with the same keep-pruned rule as Empty Trash (which has no journal). It is shared with `trash_empty` through `discard_trashed`. CLI `lazuli remove`, IPC `trash_remove`. Delete on a top-level Trash row asks in a new dialog (focus on Cancel), then removes only that row; a row inside a trashed Folder ignores Delete. No menu item added. Report: [report](../assets/126-remove-one-trash-item-for-good-report.md).

Timing: wall 2h35m, active 16m, user 0s, wait 2h19m, blocked 0s | setup 2h35m, audit 34s (1 round) | tools 48 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 140k | cost $2.17 sonnet-5-5 + $0.01 haiku-5-5
