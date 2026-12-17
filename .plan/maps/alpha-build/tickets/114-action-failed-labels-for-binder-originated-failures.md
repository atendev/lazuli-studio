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

- [x] Rename, move and put back failures show a labelled Action failed dialog.
- [x] Vitest tests cover each label.

## Answer

Yes. `guarded` and `BinderApi.onFailure` now carry an action label (`onFailure(error, action?)`), and every Binder action passes one, so Action failed names it as its title (the 088 pattern). `ProjectWindow`'s guard forwards the label to its `onFailure`.

Labels: "Couldn’t rename the Item", "Couldn’t move the Item", "Couldn’t put the Item back", "Couldn’t move to the Trash" (menu, Delete key and drop on Trash), "Couldn’t create the Document" / "Couldn’t create the Folder" (Binder menus), "Couldn’t empty the Trash".

Tests: `Binder.test.tsx` has one test per label; `ProjectWindow.test.tsx` asserts the Delete label end to end.

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | implement 3m | tools 19 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 87k | cost $0.62 sonnet-5-5 + $0.01 haiku-5-5
