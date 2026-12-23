---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T10:12:48Z
---

## Question

Check the custom title bar and in-app menus on a GNOME session (Mutter, Wayland and X11) and on a real X11 window manager.

## What is known

- [Check window chrome on GNOME, X11 and scaling](065-check-window-chrome-on-gnome-x11-and-scaling.md) passed seven configs on virtual KWin and could not reach GNOME or a real X11 session. This host has no `gnome-shell`, and Xorg needs the real GPU.
- Under Xwayland on a 1.5 output the start window opened at 733x533 logical instead of 1100x800.
- The top-right and bottom-left resize corners were not driven. Dark theme and a Project window were not checked.
- Needs a machine with both setups. Never use the user's real screen without asking.

## Done when

- [ ] Drag, snap, resize (all eight edges and corners), the three window buttons, the 1px border and the menus are each recorded pass or fail on GNOME Wayland, GNOME X11 and a real X11 window manager, in light and dark.
- [ ] Mutter tiling, the client-side title bar and Super+drag behave, and the start window size at 1.5 is explained.
- [ ] Each failure has a ticket.
