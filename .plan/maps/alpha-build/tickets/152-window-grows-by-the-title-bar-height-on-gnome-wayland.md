---
type: task
blocked_by: []
assets: ["070-check-window-chrome-on-gnome-and-real-x11-report.md"]
claimed_by: wfm-alpha-build-master-1798042687
claimed_at: 2026-12-23T16:18:40Z
---

## Question

Why does the window grow 37 px on GNOME Wayland, and how is it stopped?

## What is known

- Found by [Check window chrome on GNOME and real X11](070-check-window-chrome-on-gnome-and-real-x11.md) in Docker; see its report for the setup and measurements.

## Answer

tao removes the decorations after `set_visible`, so on GNOME Wayland the window mapped while still decorated and was sized 37px too tall (GTK's header bar, inferred from a runtime probe). The height was then saved and grew again on each launch. On Linux, every page window is now built hidden and then shown (`open_window` in `apps/desktop/src-tauri/src/host.rs`). GNOME Wayland opens at 1100x800 and keeps 1000x600 across two relaunches. Sizes already saved too tall are left alone. See [the report](../assets/152-window-grows-by-the-title-bar-height-on-gnome-wayland-report.md).

Excluded: patching tao, changing the titlebar widget after build (tried, no effect), subtracting 37px when saving.

Timing: wall 23m, active 22m, user 0s, wait 47s, blocked 0s | setup 20m, audit 2m (2 rounds), fix 41s | tools 65 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 165k | cost $1.48 sonnet-5-6 + $0.46 opus-5-5
