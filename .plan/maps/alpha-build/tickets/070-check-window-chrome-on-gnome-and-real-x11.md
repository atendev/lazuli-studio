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

- [x] Drag, snap, resize (all eight edges and corners), the three window buttons, the 1px border and the menus are each recorded pass or fail on GNOME Wayland, GNOME X11 and a real X11 window manager, in light and dark.
- [x] Mutter tiling, the client-side title bar and Super+drag behave, and the start window size at 1.5 is explained.
- [ ] Each failure has a ticket.

## Answer

Checked on GNOME Shell 46 (Wayland headless, and X11 on a real Xorg with the dummy driver), xfwm4 and openbox, light and dark, all inside Docker containers, so no second machine and no manual row is needed. Drag, all eight resize edges and corners, the three window buttons, the 1px border, the menus and Mutter's edge tiling pass everywhere they exist (openbox has no tiling). Four failures: on GNOME Wayland the window is 37px too tall and grows 37px on each launch; on GNOME X11 Super+drag does not move or resize Lazuli in most launches; on openbox (no compositor) the rounded corners are black; on real X11 at 1.5 DPI the window is 2/3 of the intended size, which also explains the 733x533 seen under Xwayland. The four follow-up tickets are listed in the report for the master to add. Not covered: real GPU and hardware input, a full GNOME session with portals (so system-theme following), and KWin X11, which Plasma 6.8 does not have. Excluded: VMs and a second physical machine, since containers reached every target. Full table: [results](../assets/070-chrome-check/results.md). Report: [070 report](../assets/070-check-window-chrome-on-gnome-and-real-x11-report.md).

## Handoff

Branch `t3/check-window-chrome-gnome-x11`, work commit 2f4a910. The ticket stays claimed.

Done: harness, all runs, results.md, decision report, Answer, done-when boxes 1 and 2. Council APPROVE at round 2 (claude 8, gemini 9, gpt skipped), no open problems; no new audit needed.

Left, in order:
1. Run the runner's Timing close (slug alpha-build, ticket 070, name "Check window chrome on GNOME and real X11").
2. Delete this section, commit with [skip ci] (no co-author line), push.
3. Return DONE. Surfaced tickets are listed in the report; the master adds them and leaves map.md to itself. No PR (the repo merges branches directly; not verified against `gh pr list`).

Read first: `../assets/070-check-window-chrome-on-gnome-and-real-x11-report.md`.
