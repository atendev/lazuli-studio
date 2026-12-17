---
type: task
blocked_by: ["115"]
assets: ["082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move-report.md"]
---

## Question

Can dropping an item on the Trash in the Binder be undone, with an undo toast or a confirm?

## What is known

- Surfaced by [082](./082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move.md): a drag to Trash has no undo. The app has no toast surface yet; [115](./115-toast-for-nothing-to-do-notices.md) decides whether one exists. Without a toast, decide on a confirm or an undo through the existing Edit menu.

## Done when

- [ ] A drop on Trash can be undone or confirmed, or the ticket is ruled out with the reason.
- [ ] Vitest tests cover the chosen path.
