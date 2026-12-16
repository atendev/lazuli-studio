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
