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
