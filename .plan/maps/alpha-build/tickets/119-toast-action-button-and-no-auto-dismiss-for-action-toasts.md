---
type: task
blocked_by: []
assets: ["115-toast-for-nothing-to-do-notices-report.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T08:10Z
---

## Question

Can the toast take an action button (such as Undo), and stay on screen until dismissed when it has one?

## What is known

- Surfaced by [115](./115-toast-for-nothing-to-do-notices.md): `useToast` and `ToastLayer` in `Toast.tsx` show text-only notices that auto-dismiss. The design spec says an action toast should not auto-dismiss.
- [116](./116-undo-or-confirm-for-a-binder-trash-drop.md) needs an Undo action for a Trash drop.

## Done when

- [ ] `useToast` can show a toast with one action button, which does not auto-dismiss and can be reached by keyboard.
- [ ] Vitest tests cover the action, the dismiss and the keyboard path; light and dark checked.
