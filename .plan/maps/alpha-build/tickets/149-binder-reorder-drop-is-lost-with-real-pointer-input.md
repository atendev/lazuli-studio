---
type: task
blocked_by: []
assets: [verify-lazuli-report.md, 149-binder-reorder-drop-is-lost-with-real-pointer-input-report.md]
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T08:39:11Z
---

## Question

Why is a Binder reorder drop lost in the v0.1.0 AppImage when the row is dragged with real pointer input and released over the drop line?

## What is known

- Found by `verify-lazuli` (row 30), native Wayland, repeated five times with the same result. Chapter 1 is dragged at a steady pace (30 steps) to the lower half of Chapter 3. The page shows the drop line (`dropline after`, below Chapter 3) and dims the dragged row (opacity 0.5), then on release the order is unchanged. Drops onto a Folder and onto the Trash work every time in the same run, and Undo restores the Trash drop.
- [A quick drop in the binder is lost](./140-a-quick-drop-in-the-binder-is-lost.md) found lost drops in the CI container under load. This one is not load or speed: the drop is slow and the machine idle. Check whether the fix for 140 is in v0.1.0.
- A second drag right after (Chapter 3 onto Part 3) also did not move the item.
- Re-run: `run.sh <AppImage> binder`.

## Done when

- [x] The cause is shown, and a reorder drop by real pointer input moves the row once, in the `binder` group of `verify-lazuli` (row 30).

## Answer

An app bug. WebKit sends only `dragenter` (and `dragleave`), no `dragover`, on a pointer move that crosses into another element, such as from the title text to the rest of the row. It drops only if the last of those events was cancelled. The Binder cancelled only `dragover`, so letting go right after such a move gave no `drop`, while the drop line stayed drawn. An event log on v0.1.0 showed this: `dragenter`, `dragleave`, `dragend`, no `drop`. The same drag ended 6 px higher dropped and moved the row.

The rows, section headers and empty rows now cancel `dragenter` with the same handler as `dragover`. Ticket 140's fix is in v0.1.0 and is a different cause. With the fixed release build, `verify-lazuli` row 30 passes; with the same harness, v0.1.0 fails it on the reorder.

The "second drag did not move" report was the harness: it wanted the moved row listed once, but a closed Folder hides it. v0.1.0 passes that step with the corrected check. Row 31 now counts places within a level, and `run.sh` no longer runs `--appimage-extract` on a binary that is not an AppImage.

Timing: wall 18m, active 18m, user 0s, wait 0s, blocked 0s | implement 14m, audit 3m (1 round) | tools 37 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 156k | cost $1.07 sonnet-5-6 + $0.23 opus-5-5
