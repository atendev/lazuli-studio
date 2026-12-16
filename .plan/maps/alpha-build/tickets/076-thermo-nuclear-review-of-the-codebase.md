---
type: research
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797395493
claimed_at: 2026-12-16T05:44:09Z
---

## Question

What would the thermo-nuclear code quality review change in the v0.1.0 codebase?

## What is known

- The user asked for this review with the `thermo-nuclear-code-quality-review` skill, run in its own subagent, alongside [Architecture review](077-architecture-review-of-the-codebase.md).
- The review is advice only. Run it once, never in a loop. Do not change code.
- The code is about 16k lines in `apps/desktop/src` plus `crates/` and `scripts/`. The biggest files are `livePreview/decorations.ts` (745), `styles.css` (852), `editorController.ts` (560), `MenuBar.tsx` (497) and `ProjectWindow.tsx` (429). The skill's 1000-line rule and its other tests apply to what exists, not only to a diff, so review the shipped code at its current size and shape.
- Skip generated files, `bindings.ts`, lockfiles, fixtures and `node_modules`.

## Done when

- [x] `assets/076-thermo-review.md` lists high-conviction findings ranked as the skill says (structural regressions, missed simplifications, spaghetti, boundaries, file size), each with file and line, the problem, and the proposed move.
- [x] Every finding the user may want fixed is a surfaced ticket, grouped so related ones are one ticket.

Timing: wall 7m, active 6m, user 0s, wait 59s, blocked 0s | research 4m, audit 2m (1 round) | tools 92 (70 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 122k | cost $2.65 sonnet-5-5 + $0.01 haiku-5-5

## Resolution

The review is in [076-thermo-review.md](assets/076-thermo-review.md): four defects (a panic on non-ASCII names in `binder.rs` and `watch.rs`, the watcher holding the Project lock across a reconcile, dead `block` pieces in live preview, a debug crash hook and silent fallbacks) and structural moves led by `binder.rs` (1127 lines) and `shell.rs` (1099 lines). Audit round 1: Claude 8, Gemini 8, GPT skipped for quota. Report: [076 report](assets/076-thermo-nuclear-review-of-the-codebase-report.md).
