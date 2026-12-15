---
type: task
blocked_by: []
assets: []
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

- [ ] Where the delete works, Ctrl+Backspace removes only one copy, with a test.
- [ ] WebKitGTK as it is today still shows the word once.
