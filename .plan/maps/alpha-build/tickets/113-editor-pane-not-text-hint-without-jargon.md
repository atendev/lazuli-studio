---
type: task
blocked_by: []
assets: ["083-binder-keyboard-row-focus-tooltips-and-empty-rows-report.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T07:17Z
---

## Question

Can the EditorPane hint for a file that is not text drop the "UTF-8 / 16 MB" jargon?

## What is known

- Surfaced by [083](./083-binder-keyboard-row-focus-tooltips-and-empty-rows.md): the last part of finding F67 sits in EditorPane, outside the Binder files 083 owned.

## Done when

- [ ] The not-text hint says in plain words why the file cannot be opened and what the user can do.
- [ ] A Vitest test covers the new copy.

## Answer

Yes. The not-text hint now reads: "Lazuli can only open plain text files that aren’t very large, and this one is either not plain text or too big. It stays as it is and Lazuli never changes it. To edit it, open it in another app." `EditorPane.test.tsx` covers the copy. Council (single-mode, Claude seat): APPROVE, round 1, score 9.

Timing: wall 1m, active 1m, user 0s, wait 0s, blocked 0s | setup 46s | tools 12 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 71k | cost $0.35 sonnet-5-5 + $0.01 haiku-5-5
