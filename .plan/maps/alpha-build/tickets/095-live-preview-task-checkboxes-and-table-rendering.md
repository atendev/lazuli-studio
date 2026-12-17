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

- [ ] The user decides each: task checkboxes and tables, in or out of v0.1.0.
- [ ] If in, a build ticket exists for it; if out, `docs/v010-scope.md` or the dialect page says so.
