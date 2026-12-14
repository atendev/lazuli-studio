---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797217461
claimed_at: 2026-12-14T03:53:58Z
---

## Question

Ctrl+Backspace right after a Mozc commit probably still doubles the word in the Name, find and rename fields. Check, and fix if it does.

## What is known

- [Mozc Ctrl+Backspace doubles text](059-mozc-ctrl-backspace-doubles-text.md) fixed the editor only (`apps/desktop/src/imeUndo.ts`, installed in `editorController.ts`).
- The same WebKitGTK cause should apply to plain inputs, for example `apps/desktop/src/NewProjectDialog.tsx`. This is inferred from the code; nobody has run it.

## Done when

- [ ] Each text field is checked with real Mozc on a virtual display, and the result is recorded.
- [ ] Any field that doubles the word shows it once, with a test.
