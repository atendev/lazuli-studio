# 065 window chrome check: results (measured 2026-12-16 UTC)

Built app: `cargo build -p lazuli-desktop` (debug, custom-protocol) at branch `t3/check-window-chrome-gnome-x11-scaling` (master batch with 061 and 062 merged). Driven in a private `dbus-run-session kwin_wayland --virtual` (socket `wl-chrome065`, own XDG dirs, one config dir per run). Input: KWin fake-input client (`harness/input.c`), window geometry from a KWin script (`harness/geo.js`), borders from pixel rows of Spectacle shots (`harness/px.py`). Per-run logs: `logs/<config>.log` (geometry lines and results). Menu shots: contact sheets for W1, W1.5 and X1.5 in `shots/`, the eight X1 menu shots in `shots/x1-menus/` (m1 Alt alone, m2 Escape, m3 File click, m4 hover to Edit, m5 Escape, m6 F10, m7 F10 then Down, m8 Alt+F). Start window used for the menus and buttons; geometry pass/fail comes from KWin frame rectangles, not from the page.

Configs: **W1** Wayland 1x, **X1** Xwayland (`GDK_BACKEND=x11`, confirmed by `xdotool search`) 1x, **W1.25**, **W1.5**, **W2** Wayland with a real output scale set by `kscreen-doctor` inside the private session, **X1.5** Xwayland on a 1.5 output (KWin default: X11 clients unscaled), **X-GDK2** Xwayland with `GDK_SCALE=2` at output scale 1 (stands in for an X11 session with 200% toolkit scaling).

| Check | W1 | X1 | W1.25 | W1.5 | W2 | X1.5 | X-GDK2 |
|---|---|---|---|---|---|---|---|
| Drag by the bar | pass | pass | pass | pass | pass | pass | pass |
| Double-click bar: maximise, restore | pass | pass | pass | pass | pass | pass | pass |
| Snap to left edge (half tile) and drag off restores size | pass | pass | pass | pass | pass | pass | pass |
| Resize: bottom-right corner, top, left, top-left corner, right, bottom | pass | pass | pass | pass | pass | pass | pass |
| Minimise button (window minimised) | pass | pass | pass | pass | pass | pass | pass |
| Maximise button, press again restores | pass | pass | pass | pass | pass | pass | pass |
| Close button (app exits) | pass | pass | pass | pass | pass | pass | pass |
| 1px border on all four sides | pass | pass | pass (1.25 px, blended) | pass (1.5 px, blended) | pass (2 px) | pass (1 px) | pass (2 px) |
| Border kept when tiled, gone when maximised (W1) | pass | - | - | - | - | - | - |
| Menus: click opens, hover switches, Escape closes | pass | pass | - | pass | - | pass | - |
| Menus: Alt alone, Alt+F | pass | pass | - | pass | - | pass | - |
| Menus: F10 | inconclusive | inconclusive | - | inconclusive | - | inconclusive | - |

`-` = not run in that config.

## Not tested (setup named)

- **GNOME (Mutter, Wayland and X11 sessions)**: no `gnome-shell`/`mutter` on this host and no GNOME flatpak compositor; installing system packages is not allowed. Open: Mutter's own edge tiling, its handling of an undecorated GTK window with tao's empty client-side title bar, and its Super+drag and Alt+F8 resize.
- **Real X11 session with a window manager (Xorg + a WM)**: only `Xorg` with `modesetting` is installed, which needs the real GPU and a free VT, so it would take over the user's screen. No other X11 WM exists on the host (KWin 6.8 has no X11 session). The Xwayland runs under KWin are the nearest stand-in and cover the X11 code path of GTK, tao and WebKitGTK, but not another WM's move and resize protocol.
- **Wayland fractional-scale-v1 protocol**: WebKitGTK/GTK3 has no support, so at 1.25 and 1.5 the app renders at integer scale and KWin resamples. That is what the user gets, and the border stayed continuous.
- Dark theme and the Project window (menus and bar were checked in the start window only; the bar is the same component).

## F10 is inconclusive

In all four menu configs the shots after F10 (m6) and after F10 then Down (m7) are byte-identical to the shot after Escape (m5), with the focus ring still on Edit from the earlier hover. `MenuBar.tsx` toggles the bar off when F10 is pressed while it already holds focus, and the harness probably pressed F10 in that state (not confirmed), so the sequence cannot show F10 entering the bar. It also shows no menu opening on Down. Whether F10 works from a fresh window is unproven here. Alt alone (m1, mnemonic underlines and a ring on File) and Alt+F (m8, File menu open) are shown. The pointer checks are m3 and m4.

## Observations (not chrome failures)

- X1.5: the start window opened as 733x533 logical (1100x800 physical X px), so 2/3 of the intended size under KWin's default "X11 apps scale themselves".
- Escape with no earlier focus leaves the focus ring on the menu button rather than going elsewhere (the start window has no editor to return to).
