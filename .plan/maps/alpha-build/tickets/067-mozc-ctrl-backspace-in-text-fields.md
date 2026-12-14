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

- [x] Each text field is checked with real Mozc on a virtual display, and the result is recorded.
- [x] Any field that doubles the word shows it once, with a test.

## Answer

It did double: with real Mozc on a virtual display, the New project name, Binder rename, Find and Replace with fields all showed `日本語日本語`. Location is read-only and was not tried. All four now show the word once ([event log](../assets/067-mozc-event-log.md)).

The cause is the one from [Mozc Ctrl+Backspace doubles text](059-mozc-ctrl-backspace-doubles-text.md). `imeUndoInFields()` in `apps/desktop/src/imeUndo.ts`, installed once in `App.tsx`, listens on `document` and removes the old copy with `setRangeText` in `compositionupdate`, under the same conditions as the editor. The editor and the fields share one state machine. Tests: `imeUndoFields.test.tsx` and `tests/e2e/imeFields.spec.ts`. Checklist row 7b covers the real keys.

Excluded: a handler on each field, and a second copy of the editor's logic.

Audit: APPROVE in round 3 ([report](../assets/067-mozc-ctrl-backspace-in-text-fields-report.md)). Browser tests pass on Chromium (538 Vitest, 48 Playwright); WebKit runs on CI.

Known limit: the same as for the editor. Where the IME's delete does work, the same word typed twice could lose both copies.

Timing: wall 55m, active 28m, user 0s, wait 2m, blocked 0s | implement 24m, audit 4m (3 rounds), record 57s, handoff 34s | tools 121 (4 subagent) | limits 0, compactions 0, handoffs 2 | ctx peak 155k | cost $3.88 sonnet-5-5 + $0.01 haiku-5-5
