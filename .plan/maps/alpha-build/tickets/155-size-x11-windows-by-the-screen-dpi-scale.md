---
type: task
blocked_by: []
claimed_by: wfm-alpha-build-master-1798077159
assets: ["070-check-window-chrome-on-gnome-and-real-x11-report.md", "155-size-x11-windows-by-the-screen-dpi-scale-report.md"]
---

## Question

Why does the X11 window size ignore the screen's DPI scale?

## What is known

- Found by [Check window chrome on GNOME and real X11](070-check-window-chrome-on-gnome-and-real-x11.md) in Docker; see its report for the setup and measurements.

## Answer

On X11, WebKit zooms the page by GDK's screen resolution over 96 (`Xft.dpi`, `GDK_DPI_SCALE`), but GTK sizes windows by the integer scale factor only. The shell now multiplies window and minimum sizes by that factor on X11, caps an enlarged window to the monitor's work area, and saves page pixels. At 144 DPI openbox and xfwm4 open a 1650x1080 window with a 1100 wide page; GNOME X11 maximises it. 1x and Wayland are unchanged. About, Keyboard Shortcuts, a live DPI change and a second monitor were not checked. Excluded: scaling on Wayland, and reading `gtk-xft-dpi`, which misses `GDK_DPI_SCALE`. See [the report](../assets/155-size-x11-windows-by-the-screen-dpi-scale-report.md).

Timing: wall 11m, active 11m, user 0s, wait 0s, blocked 0s | setup 32s, implement 9m, audit 37s (1 round) | tools 34 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 138k | cost $0.88 sonnet-5-6 + $0.29 opus-5-5
