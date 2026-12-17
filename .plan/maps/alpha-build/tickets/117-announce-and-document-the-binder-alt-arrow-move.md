---
type: task
blocked_by: []
assets: ["082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move-report.md"]
claimed_by: wfm-alpha-build-master-1797499007
claimed_at: 2026-12-17T09:32Z
---

## Question

Can the Binder Alt+Arrow move announce its result to screen readers and appear in the Shortcuts window and docs?

## What is known

- Surfaced by [082](./082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move.md): the keyboard move works but has no live-region announcement and no help entry. Shortcuts window comes from [089](./089-about-and-shortcuts-windows.md); `docs/formatting-shortcuts.md` style applies.

## Done when

- [ ] A move says where the Item went in a live region.
- [ ] Alt+Arrow is listed in the Shortcuts window and the shortcut docs.
- [ ] Vitest tests cover both.
