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
