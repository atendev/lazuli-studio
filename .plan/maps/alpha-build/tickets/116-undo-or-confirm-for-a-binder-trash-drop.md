---
type: task
blocked_by: ["119"]
assets: ["082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move-report.md"]
claimed_by: wfm-alpha-build-master-1797496533
claimed_at: 2026-12-17T08:36Z
---

## Question

Can dropping an item on the Trash in the Binder be undone, with an undo toast or a confirm?

## What is known

- Surfaced by [082](./082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move.md): a drag to Trash has no undo. A text-only toast exists since [115](./115-toast-for-nothing-to-do-notices.md); [119](./119-toast-action-button-and-no-auto-dismiss-for-action-toasts.md) adds the action button an Undo needs.

## Done when

- [ ] A drop on Trash can be undone or confirmed, or the ticket is ruled out with the reason.
- [ ] Vitest tests cover the chosen path.

## Answer

Yes. A drop on the Trash now shows an Undo toast, "Moved “<name>” to the Trash.", after the trash succeeds. Undo calls `item_put_back`, which returns the Item to its old parent, index and name. A failed trash shows Action failed and no toast; a failed Undo shows Action failed too. A confirm dialog was excluded: the move is reversible and a confirm would slow a common drag. Delete and the Move to Trash menu item are unchanged. Done through an optional `BinderApi.trashedByDrop`, with three vitest tests in `ProjectWindow.test.tsx`. Report: [assets](../assets/116-undo-or-confirm-for-a-binder-trash-drop-report.md).

Timing: wall 2m, active 2m, user 0s, wait 0s, blocked 0s | implement 1m | tools 19 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 93k | cost $0.64 sonnet-5-5 + $0.01 haiku-5-5
