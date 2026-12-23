---
type: task
blocked_by: []
assets: ["079-apply-the-074-corners-window-edge-and-inputs-in-the-app-report.md", "070-chrome-check/results-107.md", "107-check-the-rounded-window-on-real-kwin-and-gnome-report.md"]
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T12:52:20Z
---

## Question

Does the rounded, transparent window look right on the user's real KWin settings and on GNOME (Mutter)?

## What is known

- [Apply the 074 corners, window edge and inputs in the app](079-apply-the-074-corners-window-edge-and-inputs-in-the-app.md) checked the debug binary only in an isolated virtual KWin on Wayland and X11: transparent rounded corners, the hairline edge, no shadow.
- Not checked: the user's real KWin (shadows and blur settings), GNOME/Mutter and other compositors. [Check window chrome on GNOME and real X11](070-check-window-chrome-on-gnome-and-real-x11.md) is open for the same machines and can be done together.

## Done when

- [x] The user, or a run on a GNOME session, confirms the corners and edge, or a fix ticket exists for what looks wrong.
- [Ticket 070](070-check-window-chrome-on-gnome-and-real-x11.md) left a Docker image `lz070-gnome` and scripts in `assets/070-chrome-check/`. Reuse: add `kwin-wayland` to the image and a `kwin` target to `drive.py`.


## Answer

Yes. The rounded, transparent window looks right on KWin 6.8 wearing a copy of the user's effects and theme (scales 1, 1.75 and 2, light and dark) and on GNOME 46 (Wayland and X11, light and dark, scale 1): rounded corners with sharp backdrop behind them, no shadow or blur outside, the hairline, and square corners with no hairline when maximised. Krohnkite-tiled windows keep the corners and hairline, judged by eye. No fix ticket.

Reason: all pixel rows pass in 10 runs, against a striped backdrop, with a control window proving a shadow would be seen.

Not covered: the user's physical panel, and About under Xwayland. Black corners under Xwayland appear only in the KWin container, not on the host's virtual KWin; the cause is not traced.

Numbers: [results-107.md](../assets/070-chrome-check/results-107.md). Decisions: [report](../assets/107-check-the-rounded-window-on-real-kwin-and-gnome-report.md).

Timing: wall 1h03m, active 1h02m, user 0s, wait 36s, blocked 0s | implement 36m, audit 2m (2 rounds), fix 24m | tools 121 (11 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 192k | cost $3.07 sonnet-5-6 + $0.61 opus-5-5
