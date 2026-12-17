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

## Answer

Yes. A keyboard move now sets a hidden polite live region beside the Binder tree once the move succeeds ("B moved up. Position 1 of 4 in Manuscript."; "moved into F"; "moved out of F"). The Shortcuts window has a Binder group with the four Alt+Arrow keys, the shortcut docs have a Binder table, and tests cover the announcement, the rows and the docs. Audit: single-mode, round 1, APPROVE 8. Report: [117 report](../assets/117-announce-and-document-the-binder-alt-arrow-move-report.md).

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | implement 2m, audit 42s (1 round) | tools 21 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 97k | cost $0.73 sonnet-5-5 + $0.01 haiku-5-5
