---
type: task
blocked_by: []
assets: ["079-apply-the-074-corners-window-edge-and-inputs-in-the-app-report.md"]
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T12:52:20Z
---

## Question

Does the rounded, transparent window look right on the user's real KWin settings and on GNOME (Mutter)?

## What is known

- [Apply the 074 corners, window edge and inputs in the app](079-apply-the-074-corners-window-edge-and-inputs-in-the-app.md) checked the debug binary only in an isolated virtual KWin on Wayland and X11: transparent rounded corners, the hairline edge, no shadow.
- Not checked: the user's real KWin (shadows and blur settings), GNOME/Mutter and other compositors. [Check window chrome on GNOME and real X11](070-check-window-chrome-on-gnome-and-real-x11.md) is open for the same machines and can be done together.

## Done when

- [ ] The user, or a run on a GNOME session, confirms the corners and edge, or a fix ticket exists for what looks wrong.
- [Ticket 070](070-check-window-chrome-on-gnome-and-real-x11.md) left a Docker image `lz070-gnome` and scripts in `assets/070-chrome-check/`. Reuse: add `kwin-wayland` to the image and a `kwin` target to `drive.py`.
