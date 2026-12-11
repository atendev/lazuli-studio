---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T07:20:00Z
---

## Question

Check in the built app that a real Project's `.md` Documents open in the editor (the Binder row shows the title without the extension) and that the open Document is restored on relaunch.

## Decisions used

- [UI binder md documents read as other](./040-binder-md-documents-read-as-other.md): `kindOf` now reads `.md` as a Document; verified with Vitest and Playwright. A host restart cleared the seeded-reopen screenshot on the isolated KWin.

## Tests

- The tauri-driver smoke suite (ticket 028) opens a `lazuli new` Project, opens a Document, quits and relaunches.

## Done when

- [ ] The smoke suite or the release checklist (ticket 030) covers the check above.

## Notes

Surfaced by ticket 040. Overlaps ticket 037 (binder walkthrough) and ticket 041 (restore); merge them into one smoke step if convenient.
