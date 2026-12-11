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

- [x] The smoke suite or the release checklist (ticket 030) covers the check above.

## Notes

Surfaced by ticket 021. Overlaps ticket 038 (editor save and exit check); fold into one smoke step if convenient.

## Answer

The smoke suite covers it in a new spec, `apps/desktop/tests/smoke/wordcount.spec.ts`, with page-side helpers in `wordcountPage.ts`. It makes a Project with two Documents, then checks the status bar (`footer.status` first span) shows `0 words` on an empty Document, `9 words` after a 9-word sentence goes in, `14 words` after a second insertion, and `20 words` after a third that holds `**bold**` and a link (marks and link target are not counted). It then checks the saved file equals the typed text, and that the count follows the open Document when switching away and back. Text goes in as one `insertText` input event after Ctrl+End, and every wait polls observable state.

Proof: the helpers and the whole flow ran in Chromium against the mocked UI, `tsc` and `biome ci` are clean. The wdio spec itself runs only in CI's Linux job. No existing file was edited. Audit: Claude seat only (single-mode), round 2 APPROVE 8. Report: `assets/047-built-app-word-count-check-report.md`.

Timing: wall 4m, active 4m, user 0s, wait 0s, blocked 0s | implement 1m, audit 1m (2 rounds) | tools 40 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 115k | cost $1.13 sonnet-5-5 + $0.01 haiku-5-5
