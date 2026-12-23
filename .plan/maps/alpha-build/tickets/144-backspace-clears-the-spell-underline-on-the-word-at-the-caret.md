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

- [ ] Cause found: WebKit drops the mark for the word the caret touches, or something in the editor causes it.
- [ ] After Backspace the three underlines stay in the built AppImage, shown by the `text` group of `verify-lazuli` (row 2).
