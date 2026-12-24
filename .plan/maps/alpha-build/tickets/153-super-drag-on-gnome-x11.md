---
type: task
blocked_by: []
assets: ["070-check-window-chrome-on-gnome-and-real-x11-report.md"]
claimed_by: wfm-alpha-build-master-1798042687
claimed_at: 2026-12-23T16:18:40Z
---

## Question

Why does Super+drag not move or resize the window on GNOME X11?

## What is known

- Found by [Check window chrome on GNOME and real X11](070-check-window-chrome-on-gnome-and-real-x11.md) in Docker; see its report for the setup and measurements.

## Answer

tao removes the decorations after `set_visible`, so the window mapped while still decorated. On GNOME X11, Mutter then started framing it, and in most launches it never got Super+drag (that Mutter drops its button grabs there is inferred, not read from its source). Linux page windows are now built hidden and then shown, the same `open_window` change as [Window grows by the title bar height on GNOME Wayland](152-window-grows-by-the-title-bar-height-on-gnome-wayland.md). Super+drag and Super+middle-drag passed in 10 of 10 GNOME X11 launches. See [the report](../assets/153-super-drag-on-gnome-x11-report.md).

Excluded: patching tao, remapping the window after build.

Timing: wall 42m, active 42m, user 0s, wait 0s, blocked 0s | setup 30s, implement 40m, gate 1m | tools 57 (11 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 144k | cost $1.13 sonnet-5-6 + $0.00 haiku-5-5 + $0.44 opus-5-5
