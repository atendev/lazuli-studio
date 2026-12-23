# Report: ticket 073, confirm the rename field flake from CI

## Decisions

1. **Is the flake still happening?** Options: read CI logs, start new CI runs. Chosen: read logs only (runs are not allowed here). Main thread. Of 164 runs since the ticket 072 merge, 15 passed with the Binder smoke spec passing, and none of 146 failures was a smoke failure.
2. **Did the retry fire?** Run 49723930871 (tag v0.1.0, Install check .deb job) logged `rename field missing after double-click 1`, and the retry rescued it. Main thread.
3. **What caused it?** Options: focus steal (ruled out: no field, editor not focused), missing row (ruled out), a dropped or never-formed double-click, an overlay holding the click, a drag start (row is draggable), field open and closed between polls. Not decidable from the log; the active element is an unlabelled div. Council seat flagged my first claim ("the div is the tree") as wrong against the code, and I corrected it.
4. **Code change?** Chosen: sharper diagnostics only (active element class, role and parent; click, dblclick and dragstart log from before the first double-click) in `apps/desktop/tests/smoke/support.ts`. Rejected: switching the retry to F2 now (hides the path under test; keep as a later option). Implementer.
5. **Done-when box:** left unticked, since neither branch holds in full.

## Audit

Single Claude seat (opus). Round 1: DISAPPROVE 4 (3 blocking: wrong tree inference, incomplete cause list, no diagnostics fix; fixed). Minor: job name (fixed), run counts (fixed), denominator (noted), checkbox (fixed).

## Not run

No dependencies installed here, so `tsc` and `biome` did not run on the smoke helper edit.
