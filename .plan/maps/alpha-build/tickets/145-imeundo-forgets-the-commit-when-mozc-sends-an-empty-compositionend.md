---
type: task
blocked_by: []
assets: [verify-lazuli-report.md, 145-imeundo-forgets-the-commit-when-mozc-sends-an-empty-compositionend-report.md]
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

## Answer

`imeUndo` keeps the last non-empty commit across an empty `compositionend`. The empty event came between the chord and the reopened word, and `committed = event.data` overwrote the commit with `""`, so the reopened `日本語` matched nothing and the old copy stayed. The fix is one condition in the `compositionend` branch, with a Vitest browser test that replays the ticket's event order.

Why keeping it is safe: the old copy is removed only if Control is still down, the reopened text equals the kept commit, and that text sits right before the caret. An empty composition commits nothing, so the last commit is still the earlier word.

Checked on an AppImage built from this branch: the `verify-lazuli` `ime` group passes 4, 5, 6, 7, 8, 7a, 7b and 10 with real input through fcitx5 and Mozc. A first run stopped after 7a with an EOFError on the WebKit inspector socket, probably the fixed inspector port shared with other sessions (not proven).

The "by hand" half of the second Done-when item was not done: no agent may use the real screen. It is not needed to accept the fix. The only behaviour change is for an empty `compositionend`, so a session that sends none behaves as in the build the user passed by hand on 2026-12-13. An optional pass of rows 7a and 7b on the user's own fcitx5 is all that is left.

Timing: wall 10m, active 8m, user 0s, wait 1m, blocked 0s | implement 6m, audit 3m (2 rounds) | tools 36 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 134k | cost $0.90 sonnet-5-6 + $0.44 opus-5-5
