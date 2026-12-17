# Decision report: Live preview task checkboxes and table rendering (095)

Run: wayfinder-runner, auto mode, child of wayfinder-master. Type: grilling. Branch `t3/live-preview-checkboxes-tables-decision`.

**Result: both stay out of v0.1.0 (later).** Task items keep `[ ]` and `[x]` as text, and tables keep the mono source block, as the planning map's Live preview scope ticket decided. Two "later" rows were added to the Editor table in `docs/v010-scope.md`. No build ticket was surfaced. The user has not reviewed these decisions, because a grilling subagent stood in for the user in auto mode.

## Decisions

| # | Question | Options | Choice | Made by | Reason |
|---|---|---|---|---|---|
| Q1 | Task list checkboxes in v0.1.0? | out (text, as planned) / display-only box glyph / clickable box that toggles `[ ]` and `[x]` in the file | out, later | main thread proposed, grilling subagent (sonnet) accepted | Planning ticket 014 decided it and no error was found, and the build map does not reopen planning decisions. F09 is low and the audit classed it as scope. A clickable box adds a widget-to-file write path through auto-save. Task lists are rare in manuscripts. |
| Q2 | Table rendering in v0.1.0? | out (source block, as planned) / rendered widget that swaps to source when the cursor enters / editable grid | out, later | main thread proposed, grilling subagent accepted | Partial rule 6 (the cursor never moves other lines) means a rendered table needs a design that keeps its place and height when the cursor enters it, and that design needs a user-approved mock. A `|` inside `[[Name\|alias]]` in a cell makes the parse ambiguous, and partial rule 1 sends ambiguous spans to source. Tables are rare in manuscripts. |
| Q3 | Where to record "out"? | two rows in the `docs/v010-scope.md` Editor table / no edit (the dialect page already says it) / edit both pages | scope page rows, dialect page unchanged | main thread proposed, grilling subagent accepted | The dialect page already states the behaviour. The scope page is where readers check what v0.1.0 includes. |
| Q4 | Surface follow-up tickets? | none / one later-release ticket each | none | main thread proposed, grilling subagent accepted | The build map's destination is v0.1.0, and later work sits past it. The scope rows are the record. The master may list both under Out of scope. |

Glossary: no change. "Kept form" in `CONTEXT.md` already covers both forms.

## Audit

- Council auto mode. The first `get_usage` call gave two seats (Claude and Gemini). The Gemini seat (`gemini-4-neon`) failed with "Individual quota reached, resets in 89h". A refreshed `get_usage` then reported the Gemini weekly quota used up (Copilot had 18 credits, at or below 20), so `council.mode` was `single`, and the council ran single mode with the Claude seat (haiku). The master asked for two seats, but Gemini could not sit.
- Round 1: claude DISAPPROVE 6.
  - Blocking: "The user decides each" was unmet because a subagent decided. Rebutted: the runner's Auto mode section makes the grilling subagent's decisions the resolution, and ticket 046 set the precedent of saying the user has not reviewed it. The seat dropped it in round 2.
  - Minor: the scope row stated the table height change as a fact. Fixed: the row now states the design requirement that follows from rule 6.
- Round 2: claude APPROVE 9, no problems.
- Minor problems declined: none.

## Checks

- Docs only. The tests that read `docs/v010-scope.md` (`menuModel.test.ts`, `formatting/shortcuts.test.ts`, `src-tauri/tests/menu.rs`) parse only the menu table rows and `CmdOrCtrl+` keys, which the new rows do not touch. No gate was run.
- Deslop: nothing to remove.

## Skipped gates

- Commit gate (step 5): commit without asking, per the master's brief.
- CI (steps 6 and 7): skipped. GitHub CI cannot run on this account.
