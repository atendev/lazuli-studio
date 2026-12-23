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

- [ ] Every automated row has a pass or fail result on a new AppImage, written to a report.
- [ ] Each failure has a ticket.
