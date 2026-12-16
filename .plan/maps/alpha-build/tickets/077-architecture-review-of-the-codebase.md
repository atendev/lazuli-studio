---
type: research
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797395493
claimed_at: 2026-12-16T05:52:53Z
---

## Question

Where would deepening modules make Lazuli easier to change and test, according to `improve-codebase-architecture`?

## What is known

- The user asked for this skill, run in its own subagent, alongside [Thermo-nuclear review](076-thermo-nuclear-review-of-the-codebase.md).
- The skill explores with a fresh sub-agent, writes an HTML report of candidates, and then grills the user on the one they pick. Do the first two steps only. Do not grill; the master asks the user which candidate to explore.
- Use `CONTEXT.md` as the glossary (the repo has no `GLOSSARY.md`) and `docs/adr/` and `docs/core-architecture.md` for decisions not to re-litigate.
- Do not run `xdg-open` and do not open any window on the user's desktop. Write the report under the scratchpad, copy it to `assets/077-architecture-review.html`, and serve it with `html_preview` and `html_render`.
- Hot spots to weigh first: the live preview decorations, the editor controller and its IME and native-editing helpers, the Binder model and its Rust counterpart, the menu model, and the Tauri command layer in `crates/`.

## Done when

- [ ] `assets/077-architecture-review.html` holds the candidate cards the skill describes, with a recommendation strength and a top recommendation, and a short `assets/077-architecture-review.md` lists the candidates in plain text.
- [ ] No code changes, and no proposed interfaces yet.

## Resolution

Architecture review done, advice only. 11 deepening candidates (2 Strong, 6 Worth exploring, 3 Speculative), in `assets/077-architecture-review.html` (md twin beside it). Top recommendation: candidate 1, one rulebook for Item kind, title and edit legality (TS copies core's name rules and has drifted: no control-character check where `names.rs:49` has one; `toLowerCase` where core uses fold). 076 findings not repeated. Decision report: `assets/077-architecture-review-of-the-codebase-report.md`. Council round 3: claude 8, gemini 9, APPROVE; gpt skipped. Declined minor: cite `IMAGE_EXT`/`DOCUMENT_EXT` lines in candidate 1 (already cited in the report).

Timing: wall 9m, active 8m, user 0s, wait 1m, blocked 0s | research 4m, audit 4m (2 rounds) | tools 81 (45 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 153k | cost $2.50 sonnet-5-5 + $0.02 haiku-5-5
