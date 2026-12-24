---
type: task
blocked_by: []
claimed_by: wfm-alpha-build-master-1798077159
assets: ["070-check-window-chrome-on-gnome-and-real-x11-report.md", "154-square-window-corners-without-a-compositor-report.md"]
---

## Question

Should the window corners be square where no compositor runs, since rounded ones show black?

## What is known

- Found by [Check window chrome on GNOME and real X11](070-check-window-chrome-on-gnome-and-real-x11.md) in Docker; see its report for the setup and measurements.

## Answer

Yes. While GDK reports the screen as not composited, a WebKit user style sheet sets `--lz-radius-window` to 0 in every Lazuli window, so the corners are square and the 1px hairline edge stays. It follows `composited-changed`, so turning compositing off or on applies to open windows. The code is `apps/desktop/src-tauri/src/window_corners.rs`. Checked in Docker: openbox and xfwm4, light and dark, all rows pass, including xfwm4 with its compositor stopped and restarted. Excluded: making the window opaque (compositing can return while it is open) and a command plus event to the page (more code for the same result). Report: [154 report](../assets/154-square-window-corners-without-a-compositor-report.md).

Timing: wall 10m, active 10m, user 0s, wait 0s, blocked 0s | setup 10m, audit 41s (1 round) | tools 37 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 133k | cost $0.85 sonnet-5-6 + $0.23 opus-5-5
