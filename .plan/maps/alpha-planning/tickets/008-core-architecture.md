---
type: grilling
blocked_by: ["002", "004", "006"]
assets: []
claimed_by: wayfinder-master-1796859488
claimed_at: 2026-12-09T23:39:00Z
---

## Question

How do the Rust core and the UI divide the work in v0.1.0? The core owns every disk read and write. Open: who holds the live document text while editing, the save model (auto-save interval, explicit save, both), what counts as dirty, how outside edits from Obsidian are detected and resolved, and the command and event list at the boundary.

## Done when

- [ ] The command and event list for v0.1.0 is written down.
- [ ] The save model and the outside-edit conflict policy are decided.
- [ ] The core's module list and the CLI harness commands are named.

## Handoff

- **Branch:** `t3/core-architecture-design`, at the `wip:` commit that adds this section. Repo has no remote, so nothing is pushed and there is no PR.
- **Done:** grilling finished in auto mode (three rounds, frontier empty). Questions, recommendations and the grilling subagent's answers are in `assets/008-grilling-log.md`. The spec is written: `docs/core-architecture.md` (text ownership, encoding envelope, auto-save model, save algorithm with base hash and three-way merge, save states, failures and quit, outside-change detection and policy, rename journal, windows/processes/machines, concurrency, case folding, format versions, snapshots, frontmatter, word count, commands and events, core modules, CLI harness). Also updated: `docs/v010-scope.md` (File > Save, auto-save), `docs/needed-screens.md` (File changed outside Lazuli choices, Save failed dialog choices, missing-Document empty state, close prompt stays later), `docs/project-format.md` (Left to other work now points at the spec), `CONTEXT.md` (Snapshot, Outside change).
- **Left, in order:** (1) council audit round 1 with the full diff `git diff wayfinder/alpha-planning-master...HEAD -- docs CONTEXT.md`, judged against the Done when list; `get_usage` showed full mode (all three seats). (2) Fix and re-audit until APPROVE, up to five rounds. (3) Write `assets/008-core-architecture-report.md` from the grilling log plus audit results. (4) Timing close, `## Answer` in this ticket, delete this section, commit. Return Decisions line to the master.
- **Council:** no round dispatched yet. Last audit round: 0.
- **Read first:** this ticket, `docs/core-architecture.md`, `assets/008-grilling-log.md`.
- **Surfaced ticket candidates:** none so far. Image paste (`attachment_add`) is conditional on the build map keeping it.
