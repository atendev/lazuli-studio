# 065 decision report: check window chrome on GNOME, X11 and scaling

Method: debug build of `lazuli-desktop` (tickets 061 and 062 merged) driven in a private `dbus-run-session kwin_wayland --virtual` with its own XDG dirs. Input came from a KWin fake-input client, geometry from a KWin script, borders from pixel rows of Spectacle shots. Scripts are in `065-chrome-check/harness/`, menu sheets in `shots/`, the per-run table in `results.md`. The raw per-run logs were not committed.

## Decisions

1. **How to cover "GNOME, real X11, fractional scaling" with no GNOME and no X11 WM on the host.**
   Options: install gnome-shell or a flatpak compositor; run Xorg on a VT; use virtual KWin with Wayland, Xwayland and real output scales; skip.
   Choice: virtual KWin in seven configs (W1, X1, W1.25, W1.5, W2, X1.5, X-GDK2). Installing packages and taking a VT are not allowed; the Xwayland runs exercise the X11 code path of GTK, tao and WebKitGTK. Made by: implementer.

2. **GNOME and real X11 are recorded as not tested, with a follow-up ticket.** The "Done when" asks for pass or fail "with any setup that could not be tested named". Open items for that ticket: Mutter edge tiling, an undecorated GTK window with tao's empty client-side title bar, Super+drag and Alt+F8 resize, another WM's move and resize protocol. Made by: implementer.

3. **No failure tickets.** All checks in all runnable configs passed. The 733x533 start window at X1.5 is KWin's default "X11 apps scale themselves" policy, the window is resizable and the chrome works, so it is not a chrome failure. Alternative: its own ticket. Choice: fold it into the GNOME/X11 ticket as an item to look at on a real X11 session. Made by: implementer, council to weigh.

4. **Fractional scale on Wayland.** WebKitGTK/GTK3 is not known to support fractional-scale-v1 (not verified against its source here); the runs showed integer-scale rendering resampled by KWin at 1.25 and 1.5. Recorded as the real user experience, not a failure; the border stayed continuous (1.25 and 1.5 px blended).

5. **Menu rows run in fewer configs.** Menus were run in W1, X1, W1.5, X1.5 (not W1.25, W2, X-GDK2). The menu is page content, so scale changes do not change its logic; W1 and X1 cover 1x on Wayland and Xwayland, W1.5 and X1.5 cover 1.5x on both. 1.25, 2x and `GDK_SCALE=2` have no menu run.

6. **Escape observation.** With no earlier focus, Escape leaves the focus ring on the menu button (the start window has no editor to return to). Not a chrome failure; the Escape check passes. Recorded here only.

7. **Evidence found during the audit.** Round 2 asked for committed evidence of the X1 menu pass. The per-run logs and the X1 menu shots were still in the measuring session's scratchpad, so they are now committed (`logs/`, `shots/x1-menus/`). Reading them showed the F10 shots (m6, m7) are byte-identical to the Escape shot (m5) in every config. `MenuBar.tsx` toggles the bar off when F10 is pressed with the bar already focused, which is the state the harness was in, so F10 is recorded as inconclusive, not pass, and a ticket re-tests it. The earlier "F10 pass" in the draft table was wrong. Also `harness/task.sh` line 28 (the post-menu click that moves focus away) lacks the `$FI` prefix, so it never ran; the script is left as it ran, with a note. The geometry checks after it do not use that click (they start from a fresh `frame0` read).

8. **Not covered:** top-right and bottom-left resize corners (the harness drives six of the eight resize handles), the tiled and maximised border outside W1, dark theme, Project window (same bar component), a physical GNOME or X11 machine.

## Audit
Filled in after the council.
