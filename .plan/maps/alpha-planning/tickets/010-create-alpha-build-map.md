---
type: task
blocked_by: ["002", "004", "005", "007", "008", "009"]
assets: []
claimed_by: wayfinder-master-1796859488
claimed_at: 2026-12-10T01:00:00Z
---

## Question

Turn the settled decisions into the alpha-build implementation map: `.plan/maps/alpha-build/map.md` with ordered build tickets that reach v0.1.0.

## Done when

- [ ] The alpha-build map exists with its destination set to a runnable v0.1.0.
- [ ] Each build ticket names its decision tickets, its tests and its done test.
- [ ] `docs/needed-screens.md` marks which build ticket needs each screen.

## Handoff

Branch `t3/create-alpha-build-map`, work commit `02132f7` (wip). Audit round 0 used. Tag `wfm-alpha-planning-010-1796859488`.

Done:
- `.plan/maps/alpha-build/map.md` and 31 tickets `tickets/001..031` written, with a dependency check (acyclic, every ticket reaches 031). Generator scripts were in the old thread's scratchpad and are not needed: edit the Markdown directly.
- `docs/needed-screens.md`: new "Build ticket" column on the "To design" table, plus a note under the intro.
- Map decisions (not tickets): CLI grows with core; image paste and `attachment_add` out of v0.1.0; blank template has empty label and status lists; Folder text not editable in v0.1.0; formatting commands are shortcuts only; About is a small window loading a React route; Empty Trash is a native confirmation; the UI resolves wikilinks with a shared `fixtures/links/` parity test; images load through the asset protocol.
- Open inputs 012 (not a blocker, read again in 009 and 019) and 013 (blocks 027 only, noted in the map Notes and ticket 027).

Left, in order:
1. Council audit (`council-audit` skill, auto mode: `get_usage` said claude + gpt seats only, gemini out of quota). Call `orchestrator_capabilities` before `delegate_task`. Save the diff (`git diff main..HEAD` is not right here; use `git show --stat 02132f7` and the files) to a file and pass its path. Check against the ticket's Done when, the map Notes and the Decisions. Up to five rounds.
2. Write the decision report to `.plan/maps/alpha-planning/assets/010-create-alpha-build-map-report.md` (skip unslop). Include the map decisions above, audit verdicts and declined minor problems.
3. Add `## Answer` to this ticket (decision, reason, excluded), delete this Handoff section, run `python3 -I ~/.claude/skills/wayfinder-runner/wf-time.py close --slug alpha-planning --ticket 010 --name '010-create-alpha-build-map' --ticket-file .plan/maps/alpha-planning/tickets/010-create-alpha-build-map.md`, commit. Do not edit the alpha-planning map.md.
4. Report DONE with the Decisions line: `[Alpha build map](./tickets/010-create-alpha-build-map.md) — .plan/maps/alpha-build/ holds 31 build tickets (001 scaffold to 031 cut v0.1.0), each naming its decision tickets, tests and done test; screens in docs/needed-screens.md carry a Build ticket column; open 012 is an input to 009 and 019, open 013 blocks 027.` Surfaced: none.

Read first: `.plan/maps/alpha-build/map.md`, a few tickets (001, 017, 019, 031), `docs/needed-screens.md` lines 20-45.
Likely audit angles: every ticket has Question, Decisions used, Tests, Done when with a Done test; the screens column covers all v0.1.0 rows; blocked_by chain sane; nothing re-decides a resolved ticket.
