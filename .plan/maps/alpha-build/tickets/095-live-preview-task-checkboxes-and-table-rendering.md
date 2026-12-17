---
type: grilling
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797489039
claimed_at: 2026-12-17T06:31:12Z
---

## Question

Does v0.1.0 render task list checkboxes and tables in live preview, or do they stay raw text and a source block as the dialect page says?

## What is known

- F09 in [UI audit findings](../assets/075-ui-audit-findings.md): task items show as raw `[ ]` and `[x]`, and a table shows as raw pipes.
- `docs/markdown-dialect.md` (lines 55 and 85) says task items show `[ ]` as text and tables show as a source block in v0.1.0, so today this is scope, not a bug. The audit kept it as a note.
- Decision for the user: keep the dialect as written, or bring checkboxes (clickable?) and tables into v0.1.0 and build a ticket for each.

## Done when

- [x] The user decides each: task checkboxes and tables, in or out of v0.1.0.
- [x] If in, a build ticket exists for it; if out, `docs/v010-scope.md` or the dialect page says so.

## Answer

Both stay out of v0.1.0 and are marked later. The planning map's Live preview scope decision stands unchanged.

- **Task list checkboxes: later.** A task item renders as a list item, and `[ ]` or `[x]` shows as text after the marker, with no checkbox to click. A clickable box would add a write path from a rendering widget through auto-save. A display-only box adds widget work for a form that manuscripts rarely use.
- **Table rendering: later.** A GFM pipe table stays a mono source block. Partial rule 6 (the cursor never moves other lines) means a rendered table needs a design that keeps its place and height when the cursor enters it, and that design needs a user-approved mock. A `|` inside a `[[Name|alias]]` cell also makes the parse ambiguous, which partial rule 1 sends to source.
- **Recorded in** two "later" rows in the Editor table of `docs/v010-scope.md`, each linking to the dialect page. `docs/markdown-dialect.md` already states the behaviour, so it is unchanged.
- **Excluded:** a display-only checkbox glyph, a clickable checkbox, a rendered table widget and an editable grid. No build ticket was surfaced.

Decided in auto mode: a grilling subagent stood in for the user, so the user has not reviewed these choices. The council ran single mode (Gemini's weekly quota was used up) and gave APPROVE 9 in round 2. Report: [095 report](../assets/095-live-preview-task-checkboxes-and-table-rendering-report.md).

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | grill 50s, audit 1m (2 rounds) | tools 40 (7 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 113k | cost $1.73 opus-5-5 + $0.01 haiku-5-5 + $0.10 sonnet-5-5
