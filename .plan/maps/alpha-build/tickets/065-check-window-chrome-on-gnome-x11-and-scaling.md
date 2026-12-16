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

## Handoff

Branch `t3/check-window-chrome-gnome-x11-scaling`. Context limit hit after the measuring was done; no code changed, no audit run yet (audit round 0 of 5).

Done: built the debug app and ran the full check matrix on virtual KWin. All results, setup and the "could not be tested" list are in `.plan/maps/alpha-build/assets/065-chrome-check/results.md`; logs in `logs/`, menu sheets in `shots/`, scripts in `harness/` (they point at old scratchpad paths: `S=` in run.sh/task.sh and the fi helper `input.c` socket `wl-chrome065`). Everything passed in the 7 configs I could run. Not tested: GNOME and a real X11 WM.

Left, in order:
1. Decide failures: none found, so no failure tickets. Surface one ticket for GNOME and a real X11 session (needs a machine with them; the user can run `harness/` ideas by hand) and, optionally, one for the 733x533 start window under X11 at a 1.5 output (observation only; ask the council whether it is a failure).
2. Write `## Answer` in this file, the decision line for the master, and the report `assets/065-check-window-chrome-on-gnome-x11-and-scaling-report.md` (skip unslop).
3. Run `council-audit` on the ticket's Done when checklist, up to 5 rounds (claude, gemini, gpt seats as quota allows).
4. Run `python3 -I ~/.claude/skills/wayfinder-runner/wf-time.py close --slug alpha-build --ticket 065 --name 'Check window chrome on GNOME, X11 and scaling' --ticket-file <this file>`, delete this Handoff section, commit, push (no force), open a PR against `wayfinder/alpha-build-master` if the repo uses PRs, and return DONE in the master's report format. Leave map.md alone.

Read first: results.md, then this ticket.
