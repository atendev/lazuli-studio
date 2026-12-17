---
type: task
blocked_by: []
assets: ["088-dialog-and-start-screen-overflow-and-copy-report.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T08:10Z
---

## Question

Can Action failed name the action (rename, move, put back) when the failure starts in the Binder?

## What is known

- Surfaced by [088](./088-dialog-and-start-screen-overflow-and-copy.md). 088 labelled ProjectWindow failures (Empty Trash, new Document or Folder, move to Trash); Binder-originated failures stay generic. [083](./083-binder-keyboard-row-focus-tooltips-and-empty-rows.md) is now merged, so the Binder files are free.

## Done when

- [ ] Rename, move and put back failures show a labelled Action failed dialog.
- [ ] Vitest tests cover each label.
