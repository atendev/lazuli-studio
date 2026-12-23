---
type: task
blocked_by: ["072"]
assets: []
claimed_by: wfm-alpha-build-master-1797990566
---

## Question

What made the Binder rename field fail to appear in CI run 49704827245, and is it gone?

## What is known

- [Binder smoke spec flaked on first add](072-binder-smoke-spec-flaked-on-first-add.md) could not confirm the cause. The editor was focused 3 ms before the double-click, and the log shows no later `controller.focus()`.
- Ticket 072 fixed one real defect on the same path (the editor stole focus from the rename field), added a labelled retry to `renameRow`, and added page-state diagnostics that log when the field does not appear.
- Do this only if a later CI run shows the retry or the diagnostics firing. If CI stays green, close it as not reproduced.

## Done when

- [ ] The diagnostics from a failing run name the cause and it is fixed with a test, or several CI runs in a row show neither retry nor diagnostics and the ticket is ruled out. (Neither branch holds in full; see the Answer. Resolved as narrowed, with sharper diagnostics.)

## Answer

The flake is not gone, and its cause is still not proven. It has not failed a CI run since the ticket 072 changes landed, and the one time it happened the retry rescued it. The evidence names no fix, so the only change is sharper diagnostics in the smoke helper.

Evidence (read from CI logs only; no run was started):
- The ticket 072 changes reached `main` at 2026-12-16 03:52 UTC. Of the 164 runs created since, 15 passed, and each of the 15 shows `smoke/binder.spec.ts` passing (11 on 2026-12-16, 4 on 2026-12-21).
- None of the 146 failed runs failed in the smoke suite. 138 had no failed step to read (the job failed before a step ran). Of the 8 that failed in `bun run ci`, 2 failed at an `install-action` step and 6 failed earlier gates (WebKit Vitest, `cargo fmt`). No log in any run holds "rename field did not appear".
- One passing run shows the retry firing: run 49723930871 (the `v0.1.0` tag, Install check .deb job, 2026-12-16 05:15 UTC). After the first double-click on the new "Untitled" row the field never appeared in the 2 s window, and the second double-click worked. The logged page state was `renameFields: 0`, `editorMounted: true`, `documentHasFocus: true`, `activeElement: "div"` (no label), with all six rows present.
- The same pattern as run 49704827245: a just-added Document, the editor focused one poll before the double-click.

What the state rules out and what it leaves:
- Not the focus steal that ticket 072 fixed: no rename field was open (`renameFields: 0`), and the editor did not hold focus (it would log `div[Document text]`).
- Not a missing row: all six rows are present.
- The `div` is unlabelled. The Binder tree logs as `div[Binder]` and a row as `div[Untitled]`, so focus was on some other element, and the clicks may not have landed on the row at all. What remains: the double-click never reached the row (an overlay, a menu or another element took it), `onDoubleClick` did not run, WebKitGTK did not form the `dblclick` (the row is `draggable`, so a drag start is possible), or the field opened and closed between two 100 ms polls. The log cannot tell these apart. One hit in the 15 passing runs (the denominator counts runs, and smoke ran in more than one job in some) is too rare to reproduce locally.

What changed: `renamePageState` in `apps/desktop/tests/smoke/support.ts` now also logs the active element's class, role and parent class, and `renameRow` records every `click`, `dblclick` and `dragstart` (with the target's class) from before the first double-click, so the next retry or failure shows where the clicks went and whether a `dblclick` formed. Not run: no dependencies are installed in this checkout, so `tsc` and `biome` did not run on it; CI runs them.

Decision: close the ticket as narrowed. The retry is the standing mitigation, and the sharper diagnostics make the next occurrence name its cause. If the retry shows again in a run, or the field fails to appear after three tries, the failure message and the `rename field missing after double-click` line carry the state to work from.

Surfaced: a follow-up task, "Read the rename retry logs and fix the double-click that does not start a rename", to pick up only if the retry line shows again with the new event log. A later option is F2 on the selected row as the retry path.

Timing: wall 18m, active 18m, user 0s, wait 0s, blocked 0s | implement 15m, audit 2m (2 rounds) | tools 54 (11 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 132k | cost $1.59 sonnet-5-5 + $0.49 opus-5-5
