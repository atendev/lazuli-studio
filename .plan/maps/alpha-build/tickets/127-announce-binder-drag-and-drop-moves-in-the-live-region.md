---
type: task
blocked_by: []
assets: ["117-announce-and-document-the-binder-alt-arrow-move-report.md"]
claimed_by: wfm-alpha-build-master-1797504995
claimed_at: 2026-12-17T13:50:00Z
---

## Question

Can a Binder drag-and-drop move announce where the Item went in the same live region the Alt+Arrow move uses?

## What is known

- Surfaced by [117](./117-announce-and-document-the-binder-alt-arrow-move.md): a successful Alt+Arrow move sets a hidden polite live region ("B moved up. Position 1 of 4 in Manuscript."). A drop move does not announce.

## Done when

- [ ] A successful drop move announces its result with the same wording rules.
- [ ] Vitest tests cover it.

Timing: wall 2m, active 2m, user 0s, wait 0s, blocked 0s | implement 1m | tools 14 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 79k | cost $0.52 sonnet-5-5 + $0.01 haiku-5-5

## Answer

Yes. A successful drop move sets the same hidden polite live region after the move resolves: `B moved. Position 3 of 4 in Manuscript.` inside one parent, `C moved into F. Position 2 of 2 in F.` into another parent or section. Failed moves and drops on Trash say nothing. `dropAnnouncement` in `binderModel.ts`; two Vitest tests. Report: [127 report](../assets/127-announce-binder-drag-and-drop-moves-in-the-live-region-report.md).

Decisions: drop moves announce "<Item> moved[ into <parent>]. Position N of M in <parent>." in the Alt+Arrow live region, after the move succeeds.
