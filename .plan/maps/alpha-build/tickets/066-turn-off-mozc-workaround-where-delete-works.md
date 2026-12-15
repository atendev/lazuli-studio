---
type: task
blocked_by: []
assets: [066-turn-off-mozc-workaround-where-delete-works-report.md]
claimed_by: wfm-alpha-build-master-1797324015
claimed_at: 2026-12-15T08:40:40Z
---

## Question

`imeUndo.ts` removes the old copy when Mozc reopens a committed word. Turn it off where the webview already carries out the IME's delete request.

## What is known

- Found by [Mozc Ctrl+Backspace doubles text](059-mozc-ctrl-backspace-doubles-text.md). WebKitGTK 2.54.2 never connects GTK's `delete-surrounding` signal.
- Where the IME's delete does work, typing the same word twice and pressing Ctrl+Backspace could lose both copies.
- It is not known which shipped webview versions or platforms carry the delete out. Find that out first.

## Done when

- [x] Where the delete works, Ctrl+Backspace removes only one copy, with a test.
- [x] WebKitGTK as it is today still shows the word once.

## Answer

No shipped webview is known to carry out the IME's delete. WebKitGTK 2.54.2 and upstream WebKit `main` never connect GTK's `delete-surrounding`. WebView2 and WKWebView could not be tested here and no source says either way, so `imeUndo.ts` detects it at runtime instead of by platform or version.

The undo is skipped for a chord when the webview sent a delete `beforeinput` after the commit, or when the text is shorter at the composition start than at the chord's keydown. The editor measures the live DOM text (the document lags until CodeMirror flushes), a field measures its value. A word typed twice then keeps both copies. Today's WebKitGTK sends neither signal, so it still removes the old copy ([report](../assets/066-turn-off-mozc-workaround-where-delete-works-report.md)).

Tests: four new ones in `imeUndo.test.ts` and one in `imeUndoFields.test.tsx`; each fails when its detection is removed. Vitest on Chromium passes (555), tsc and Biome are clean. Audit: APPROVE in round 2 (claude 8, gemini 9, gpt skipped for quota). Limit: nothing ran on a real WebKitGTK build, so row 7a of `docs/release-checklist.md` stays the check, with a new line for a webview that does carry the delete out.

Timing: wall 10m, active 7m, user 0s, wait 2m, blocked 0s | implement 2m, audit 3m (2 rounds), fix 3m | tools 57 (9 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 142k | cost $1.81 sonnet-5-5 + $0.02 haiku-5-5
