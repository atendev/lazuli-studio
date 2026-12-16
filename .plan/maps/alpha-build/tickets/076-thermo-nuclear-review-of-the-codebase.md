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

- [ ] `assets/076-thermo-review.md` lists high-conviction findings ranked as the skill says (structural regressions, missed simplifications, spaghetti, boundaries, file size), each with file and line, the problem, and the proposed move.
- [ ] Every finding the user may want fixed is a surfaced ticket, grouped so related ones are one ticket.
