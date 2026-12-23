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

- [x] A scratch vault holds one file per form, with a checklist.
- [ ] Each of the four results is recorded in `assets/012-dialect-check.md`.
- [ ] `docs/markdown-dialect.md` is corrected where a result disagrees with it.

Timing: wall 4m, active 3m, user 0s, wait 1m, blocked 0s | audit 4m (2 rounds) | tools 34 (9 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 98k | cost $0.81 sonnet-5-5 + $0.58 opus-5-5

## Progress

Agent half done on branch t3/obsidian-dialect-check: scratch vault `assets/012-vault/` with `CHECKLIST.md`, and `assets/012-dialect-check.md` with four empty slots. Waiting on the user to run the checks in Obsidian and fill the slots. Report: `assets/012-dialect-check-report.md`.
