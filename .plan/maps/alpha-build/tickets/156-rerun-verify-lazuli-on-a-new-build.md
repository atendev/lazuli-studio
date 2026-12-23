---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T12:52:20Z
---

## Question

Do the automated rows of `docs/release-checklist.md` pass on an AppImage built from the current `main`, after the fixes of tickets 143 to 150?

## What is known

- The first run is in `assets/verify-lazuli-report.md`, on v0.1.0 from a5a7988.
- Row 28 (ticket 147, file drop) has not been run on a rebuilt AppImage.
- Recutting the draft is not part of this ticket: the user is asked first.

## Done when

- [x] Every automated row has a pass or fail result on a new AppImage, written to a report.
- [x] Each failure has a ticket.

## Answer

Yes. Every automated checklist row passes on an AppImage built from `main` at 16e87d1 (sha256 `ba050fa6…`), built locally in an Ubuntu 22.04 container. No product failure, so no failure ticket. Row 29 shadow and blur still needs a person, and row 27 needs a Windows build. Details: [rerun report](../assets/verify-lazuli-rerun-report.md), decisions: [report](../assets/156-rerun-verify-lazuli-on-a-new-build-report.md).

Three harness gaps were fixed on the way: row 28 never dropped onto the start window, row 7b never typed into Find, and a full `/tmp` quota hung the run (`run.sh` now honors `TMPDIR`).

Excluded: recutting or publishing the draft (the user is asked first).

Timing: wall 47m, active 41m, user 5m, wait 0s, blocked 0s | implement 35m, audit 8m (3 rounds), fix 2m | tools 77 (9 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 189k | cost $1.60 sonnet-5-6 + $0.65 opus-5-5
