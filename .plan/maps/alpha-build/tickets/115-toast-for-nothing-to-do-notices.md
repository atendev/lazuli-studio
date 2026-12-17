---
type: task
blocked_by: []
assets: ["088-dialog-and-start-screen-overflow-and-copy-report.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T07:37Z
---

## Question

Does the app need a small toast for 'nothing to do' notices, such as Empty Trash from the menu when the Trash is empty?

## What is known

- Surfaced by [088](./088-dialog-and-start-screen-overflow-and-copy.md): the app has no toast component, so the menu action does nothing on an empty Trash. Decide first whether a toast fits the design system; `ask-sonner` is a project-only skill. Keep it a task only if the user accepts a toast; otherwise rule it out.

## Done when

- [x] The empty-Trash menu action tells the user there is nothing to empty, or the ticket is ruled out with the reason.
- [x] Light and dark checked; Vitest tests cover it.

## Answer

Yes. A small in-app toast fits the design system (its Toast spec already exists) and the alpha scope, so no library was added. `Toast.tsx` (`useToast`, `ToastLayer`) and `toast.css` show one notice at the bottom right, 320px wide, auto-dismissed after 5 seconds. The Empty Trash menu action now says "The Trash is already empty." when the Trash is empty. Light and dark were checked by a computed-colour Vitest test and the contrast script, not by screenshots. The toast has no action button yet, so ticket 116 still needs one for Undo.

Timing: wall 5m, active 5m, user 0s, wait 0s, blocked 0s | implement 3m, audit 1m (1 round) | tools 30 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 99k | cost $0.86 sonnet-5-5 + $0.01 haiku-5-5
