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

## Answer

Decided in auto mode with no user interview; a two-seat council (Claude and GPT, Gemini out of quota) approved in round 3 (Claude 8, GPT 10). Decision report: [the decision report](../assets/010-create-alpha-build-map-report.md).

- **The map.** `.plan/maps/alpha-build/map.md` has the destination (a runnable v0.1.0 with unsigned Linux packages in a private draft release), Notes, Decisions so far, Not yet specified and Out of scope. Its 31 tickets run from 001 (workspace scaffold) to 031 (cut v0.1.0): foundations 001-003, core modules 004-011, desktop shell 012-014, UI 015-027, end to end and release 028-031. Every ticket names its decision tickets, its tests and a done test. The dependency graph is acyclic and every ticket reaches 031.
- **Screens.** `docs/needed-screens.md` has a Build ticket column on the To design table. Each screen row names the build ticket that designs and builds it.
- **Map decisions made while charting** (no ticket): the CLI grows with the core; image paste and `attachment_add` are out of v0.1.0; the blank template has empty label and status lists; a Folder's text is not editable in v0.1.0; formatting commands are shortcuts only; About is a small window on a React route and Empty Trash is a native confirmation; the UI resolves wikilinks from the Binder tree with a shared `fixtures/links/` parity test; project images load through the asset protocol.
- **Audit fixes.** The council moved the final Empty Trash wording to ticket 016 behind a placeholder in 013, made 016 depend on 009, added a `beforeBinderAction()` hook (the refusal test is in 017), widened 028's dependencies, and gave the 008 core ticket a CLI `snapshot` test.
- **Open inputs.** [Dialect check in Obsidian](./012-dialect-check-in-obsidian.md) is not a blocker: build tickets 009 and 019 read the dialect page again when they start. [IME and spellcheck check](./013-ime-and-spellcheck-check.md) blocks build ticket 027 only.

### Excluded

A separate CLI ticket, the core word counter (it arrives with the outline), image paste, and making 012 or 013 a blocker of the whole map. Tickets 001-009, 011 and 014 were not reopened.

Timing: wall 11m, active 10m, user 0s, wait 0s, blocked 0s | setup 40s, implement 4m, audit 5m (3 rounds) | tools 65 (8 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 145k | cost $2.63 sonnet-5-5 + $0.03 haiku-5-5
