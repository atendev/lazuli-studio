---
type: task
blocked_by: []
assets: ["116-undo-or-confirm-for-a-binder-trash-drop-report.md"]
claimed_by: wfm-alpha-build-master-1797499007
claimed_at: 2026-12-17T09:50Z
---

## Question

Can the Delete key and the menu "Move to Trash" offer the same Undo toast that a drop on the Trash now has?

## What is known

- Surfaced by [116](./116-undo-or-confirm-for-a-binder-trash-drop.md): a drop on the Trash shows an Undo toast after the trash succeeds, and Undo calls `item_put_back`. The other ways to trash an Item (Delete key, context menu, menu bar) do not.
- The toast action button exists since [119](./119-toast-action-button-and-no-auto-dismiss-for-action-toasts.md). Check `docs/v010-scope.md` before adding a toast to a path the scope table does not mention.

## Done when

- [ ] Every path that trashes an Item from the Binder offers Undo, or the ticket says why a path is left out.
- [ ] Vitest tests cover each path.
