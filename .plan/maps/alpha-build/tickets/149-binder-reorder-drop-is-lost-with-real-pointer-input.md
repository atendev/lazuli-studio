---
type: task
blocked_by: []
assets: [verify-lazuli-report.md]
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

- [ ] The cause is shown, and a reorder drop by real pointer input moves the row once, in the `binder` group of `verify-lazuli` (row 30).
