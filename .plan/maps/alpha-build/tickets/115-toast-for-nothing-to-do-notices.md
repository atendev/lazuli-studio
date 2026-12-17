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

- [ ] The empty-Trash menu action tells the user there is nothing to empty, or the ticket is ruled out with the reason.
- [ ] Light and dark checked; Vitest tests cover it.
