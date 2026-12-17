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

- [x] `useToast` can show a toast with one action button, which does not auto-dismiss and can be reached by keyboard.
- [x] Vitest tests cover the action, the dismiss and the keyboard path; light and dark checked.

## Answer

Yes. `show(text, { label, run })` shows a toast with one action button; it does not auto-dismiss, has a Dismiss button, and Escape dismisses it when focused. Both buttons are native and Tab-reachable. `ToastLayer` now takes `{ toast, onDismiss }`. Report: [119 report](../assets/119-toast-action-button-and-no-auto-dismiss-for-action-toasts-report.md).

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | implement 59s, audit 2m (2 rounds) | tools 26 (7 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 87k | cost $0.71 sonnet-5-5 + $0.02 haiku-5-5
