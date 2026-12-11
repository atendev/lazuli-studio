---
type: task
blocked_by: ["038"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T07:20:00Z
---

## Question

Check in the built app that the status bar shows the Document word count and that it updates while typing in a real Project Document.

## Decisions used

- [UI word count](./021-ui-word-count.md): the counter was proved with Vitest on Chromium and a 17-fixture set; WebKit and the built app were not run on the build host.

## Tests

- The tauri-driver smoke suite (ticket 028) opens a Document, types, and reads the status bar count.

## Done when

- [ ] The smoke suite or the release checklist (ticket 030) covers the check above.

## Notes

Surfaced by ticket 021. Overlaps ticket 038 (editor save and exit check); fold into one smoke step if convenient.
