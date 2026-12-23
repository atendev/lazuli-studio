---
type: task
blocked_by: ["011"]
assets: []
claimed_by: wfm-alpha-build-master-1797995007
claimed_at: 2026-12-23T03:07:00Z
---

## Question

The Markdown dialect leaves four forms that only real Obsidian can confirm: the emoji highlight colours (`==🔵text==`), how a Comment (`==anchor==%%note%%`) renders, partial-path wikilinks, and Obsidian's own link update on rename. Every form is readable in the worst case, so this check refines the dialect and does not block it. This is hands-on: the agent prepares a scratch vault and a checklist, and the user runs the checks in Obsidian and reports.

## Done when

- [ ] A scratch vault holds one file per form, with a checklist.
- [ ] Each of the four results is recorded in `assets/012-dialect-check.md`.
- [ ] `docs/markdown-dialect.md` is corrected where a result disagrees with it.
