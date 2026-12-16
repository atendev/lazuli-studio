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
