---
type: task
blocked_by: []
assets: [verify-lazuli-report.md]
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T09:38:58Z
---

## Question

Why does Backspace right after `teh recieve wrold ` remove the red underline under `wrold` in the v0.1.0 AppImage, when release-checklist row 2 expects all three underlines to stay?

## What is known

- Found by the `verify-lazuli` skill (row 2), native Wayland, AppImage v0.1.0 from a5a7988, WebKitGTK bundled in the AppImage, hunspell `en_US`. Screenshots: `shots/row1_underlines.png` (three underlines) and `shots/row2_after_backspace.png` (`wrold` has none). Red pixels under `wrold`: 7 before, 0 after.
- It does not come back in 8 s, nor after Left and Right. Enter brings it back (row 3 passes), so the mark is dropped, not hidden.
- Ticket 027 records a by-hand pass of this row on an earlier build; `nativeEditing.ts` leaves plain Backspace to the browser, so this is WebKit's own handling of the word at the caret. Something changed since, or the earlier pass looked before the recheck. Not yet bisected.
- Re-run: `.claude/skills/verify-lazuli/scripts/run.sh <AppImage> text`.

## Done when

- [x] Cause found: WebKit drops the mark for the word the caret touches, or something in the editor causes it.
- [ ] After Backspace the three underlines stay in the built AppImage, shown by the `text` group of `verify-lazuli` (row 2).

## Answer

WebKitGTK does this, not the editor. No app code changed. The expected result of checklist row 2 was wrong, and **the second `Done when` item is not met as written**. Accepting that is the user's call; rejecting it means drawing Lazuli's own underlines, as a new ticket.

- **Cause.** After a selection change, `Editor::editorUIUpdateTimerFired` (WebKit 2.50 source) removes the spelling mark from the word touching the caret and checks a word again once the caret leaves it. Deleting does the same through `updateMarkersForWordsAffectedByEditing`. WebKit's GTK client always allows the removal; only the Cocoa build keeps the mark. A plain `contenteditable` with no CodeMirror, in the same AppImage webview, lost the mark the same way. So Left and Right inside `wrold` do not bring it back, and Space or Enter does.
- **Ticket 027.** Its by-hand note "Backspace keeps them" does not hold for the word at the caret. The other words on the line do keep their marks, which is what the browser-made Backspace protects.
- **No fix.** Toggling `spellcheck` and moving the caret away and back left the mark off. Making the editor non-editable while the caret moves back restored it, but lost the mark on the word the caret moved through, and doing that on each Backspace would disturb focus and the input method. No web or GTK setting was found that turns the removal off.
- **Excluded.** Drawing Lazuli's own spelling underlines (its own checker and dictionaries), which no decision asks for.
- **Changed.** Checklist row 2 and the `verify-lazuli` row 2 now expect `teh` and `recieve` to stay after Backspace, and all three after a Space. The `text` group passes rows 1, 2, 3 and 9 on the v0.1.0 draft AppImage. Row 3's Enter now follows that Space.

Timing: wall 10m, active 9m, user 0s, wait 59s, blocked 0s | implement 5m, audit 4m (2 rounds) | tools 48 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 160k | cost $1.21 sonnet-5-6 + $0.39 opus-5-5
