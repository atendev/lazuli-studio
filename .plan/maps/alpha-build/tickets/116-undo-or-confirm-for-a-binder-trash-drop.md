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
