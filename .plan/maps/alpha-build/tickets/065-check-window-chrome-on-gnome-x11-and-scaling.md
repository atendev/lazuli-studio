---
type: task
blocked_by: ["061", "062"]
assets: []
claimed_by: wfm-alpha-build-master-1797385425
claimed_at: 2026-12-16T01:46:00Z
---

## Question

Check the custom title bar and in-app menus where the design probe did not reach: GNOME, a real X11 session and fractional scaling.

## Build from

[Custom window chrome design](060-custom-window-chrome-design.md) probed an undecorated window on KWin only (Wayland and Xwayland). Run the check on the built app once [Custom title bar and window controls](061-custom-title-bar-and-window-controls.md) and [In-app menu bar](062-in-app-menu-bar.md) are done. Never use the user's real screen.

## Done when

- [ ] Drag, snap, resize, the three window buttons, the 1px border and the menus are each recorded as pass or fail for GNOME, real X11 and fractional scaling, with any setup that could not be tested named.
- [ ] Each failure has a ticket.

## Answer

On virtual KWin (Wayland and Xwayland, run in a private session off the user's screen), the custom title bar passes in all seven configs I could set up, and the in-app menus in the four where they were run (below): Wayland at 1x, 1.25, 1.5 and 2; Xwayland at 1x, at a 1.5 output, and with `GDK_SCALE=2`. Drag, bar double-click, edge snap with restore on drag-off, resize from the bottom-right corner, top, left, top-left corner, right and bottom (top-right and bottom-left corners were not driven), the three window buttons and the 1px border all pass. The border is 1px at 1x and under Xwayland on a 1.5 output, 1.25 and 1.5 px blended on Wayland at those scales, and 2px at 2x and with `GDK_SCALE=2`. Tiled keeps the border and maximised drops it; that was checked on W1 only. Menus (click, hover switch, Escape, Alt alone, Alt+F) pass in the four configs they were run in (W1, X1, W1.5 and X1.5); they were not run at W1.25, W2 or X-GDK2. F10 is inconclusive: the shots after it show no change; the harness probably pressed it while the bar already held focus, where the code toggles the bar off. A ticket re-tests it from a fresh window. Full table: [results](../assets/065-chrome-check/results.md). Report: [065 report](../assets/065-check-window-chrome-on-gnome-x11-and-scaling-report.md).

No failures, so there are no failure tickets. Not tested, with the setup named: GNOME (Mutter, Wayland and X11 sessions; no `gnome-shell` on the host and system installs are off limits) and a real X11 window manager (Xorg needs the real GPU and a free VT). One ticket carries both gaps. At 1.25 and 1.5 on Wayland the app rendered at integer scale and KWin resampled it (WebKitGTK/GTK3 is not known to support fractional-scale-v1); that is what a user gets, and the border stayed continuous. Dark theme and the Project window were not checked; the bar is the same component.

Council round 3: claude 8, gemini 8 (GPT seat skipped, Copilot credits low). No code changed, so no tests ran. Open: GNOME and real X11 untested; F10 inconclusive; the top-right and bottom-left resize corners were not driven.

Observation, no ticket: under Xwayland on a 1.5 output the start window opened 733x533 logical instead of 1100x800, which is KWin's default for X11 clients at fractional scale. It is folded into the follow-up ticket to look at on a real X11 session.

Timing: wall 57m, active 57m, user 0s, wait 0s, blocked 0s | implement 56m | tools 59 (0 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 156k | cost $2.22 sonnet-5-5
