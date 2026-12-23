---
type: task
blocked_by: []
assets: [verify-lazuli-report.md, ../assets/146-x11-window-position-restores-22-px-higher-than-it-was-report.md]
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T09:38:58Z
---

## Question

Why is the saved window position on X11 22 px higher than where the window was when it closed, and is the offset the title-bar height or a frame extent?

## What is known

- Found by `verify-lazuli` (row 17): `GDK_BACKEND=x11`, window moved to (333, 222) by a KWin script, File > Quit. `state.json` holds `position: {x: 333, y: 200}`, and three relaunches in a row come back at (333, 200). No further drift after the first relaunch, so it is a constant offset in what is saved, not growth.
- Row 17 expects the position to be restored. Wayland launches leave the saved state byte-identical (that half passes).
- Re-run: `run.sh <AppImage> window`.

## Done when

- [x] The saved y equals the window's y on X11, in the `window` group of `verify-lazuli` (row 17).

## Answer

The app saves the right y. KWin moved the window on the next launch: the verify session's output is 1000 px tall and the window 800 px, so at y 222 it hung 22 px off the bottom and was pushed back to 200. The 200 in `state.json` was written by the relaunches. It is not a title bar or a frame extent.

No app change. Row 17 of `verify-lazuli` now moves to (333, 137), where the window fits, and also checks the saved position. It passes. A saved position that hangs off a screen edge is still pulled inside by the window manager.

Timing: wall 13m, active 12m, user 0s, wait 36s, blocked 0s | setup 8m, audit 1m (1 round), fix 2m | tools 38 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 156k | cost $1.07 sonnet-5-6 + $0.35 opus-5-5
