---
type: task
blocked_by: []
assets: [verify-lazuli-report.md]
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

- [ ] The saved y equals the window's y on X11, in the `window` group of `verify-lazuli` (row 17).
