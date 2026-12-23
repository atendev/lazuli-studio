---
type: task
blocked_by: []
assets: [verify-lazuli-report.md]
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T08:39:11Z
---

## Question

Why does Ctrl+Backspace after a Mozc commit still double the text in the v0.1.0 AppImage when the input method sends an empty `compositionend` first, and should `imeUndo.ts` ignore it?

## What is known

- Found by `verify-lazuli` (row 7a): in a virtual KWin with fcitx5 5.1.23 and Mozc 3.35, `nihongo`, Space, Enter, Ctrl+Backspace leaves `日本語日本語` in a plain line, inside `**bold**` and at a heading end (count of 日本語 after the chord is one more than expected, and stays after Enter). With the IME off, Ctrl+Backspace deletes only the last word (that half passes).
- Row 7b shows the same in the text fields: Binder rename, Find and Replace `with` and the New project name each go from `日本語` to `日本語日本語` on Ctrl+Backspace and stay doubled after the final Enter (see also ticket 067, which fixed the field case once).
- Page events during the chord, read through the inspector: `keydown Control`, `keydown Unidentified`, **`compositionend` with empty data**, `keydown Unidentified`, `compositionstart`, `compositionupdate 日本語`, `beforeinput insertCompositionText`, `keyup Control`.
- `imeUndo.ts` sets `committed = event.data` on every `compositionend`, so the empty one wipes the remembered commit and the later `compositionupdate` no longer matches it.
- Ticket 059's harness note said fcitx did not send the delete request in the virtual session while it did in the real one; this empty `compositionend` may be part of that difference. The user's by-hand pass on 2026-12-13 stands for the real fcitx5 setup; this ticket is about the code path that breaks when the event arrives.
- Re-run: `run.sh <AppImage> ime`.

## Done when

- [ ] `imeUndo` keeps the last non-empty commit across an empty `compositionend`, or the reason it must not is written down.
- [ ] Rows 7a and 7b pass in the `ime` group of `verify-lazuli` and by hand.
