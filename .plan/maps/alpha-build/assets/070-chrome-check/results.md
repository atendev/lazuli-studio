# 070 window chrome check on GNOME and real X11 (measured 2026-12-23 UTC)

Built app: `cargo build -p lazuli-desktop` (debug, custom protocol) inside `ubuntu:24.04`, from this branch (cut from `wayfinder/alpha-build-master` at 0af2efe). Everything ran in throwaway Docker containers, off the user's screen and session, with nothing installed on the host.

- **gnome-wayland**: GNOME Shell 46 (Mutter) headless, one 1920x1080 virtual monitor. Input from Mutter virtual devices, geometry from `meta_window`.
- **gnome-x11**: GNOME Shell 46 as the X11 window manager on a real Xorg server (dummy video driver). Input from XTEST (`xdotool`).
- **xfwm4**, **openbox**: real X11 window managers on the same Xorg. xfwm4 composites; openbox has no compositor.

Each window opened on a scratch Project. Pass or fail comes from window geometry, DOM state and screenshot pixels. Per-run rows with measured values are in `results/`.

## Results

| Check | gnome-wayland-light | gnome-wayland-dark | gnome-x11-light | gnome-x11-dark | xfwm4-light | xfwm4-dark | openbox-light | openbox-dark |
|---|---|---|---|---|---|---|---|---|
| opened without a dialog | pass | pass | pass | pass | pass | pass | pass | pass |
| menus: Alt alone focuses the bar | pass | pass | pass | pass | pass | pass | pass | pass |
| menus: Escape ends bar navigation (Down opens nothing) | pass | pass | pass | pass | pass | pass | pass | pass |
| menus: click opens File | pass | pass | pass | pass | pass | pass | pass | pass |
| menus: hover switches to Edit | pass | pass | pass | pass | pass | pass | pass | pass |
| menus: Escape closes | pass | pass | pass | pass | pass | pass | pass | pass |
| menus: Alt+F opens File | pass | pass | pass | pass | pass | pass | pass | pass |
| menus: F10 from the page focuses the bar | pass | pass | pass | pass | pass | pass | pass | pass |
| border: 1px on the left | pass | pass | pass | pass | pass | pass | pass | pass |
| border: 1px on the right | pass | pass | pass | pass | pass | pass | pass | pass |
| border: 1px on the top | pass | pass | pass | pass | pass | pass | pass | pass |
| border: 1px on the bottom | pass | pass | pass | pass | pass | pass | pass | pass |
| corner transparent: top-left | pass | pass | pass | pass | pass | pass | FAIL | FAIL |
| corner transparent: top-right | pass | pass | pass | pass | pass | pass | FAIL | FAIL |
| corner transparent: bottom-left | pass | pass | pass | pass | pass | pass | FAIL | FAIL |
| corner transparent: bottom-right | pass | pass | pass | pass | pass | pass | FAIL | FAIL |
| resize: left | pass | pass | pass | pass | pass | pass | pass | pass |
| resize: right | pass | pass | pass | pass | pass | pass | pass | pass |
| resize: top | pass | pass | pass | pass | pass | pass | pass | pass |
| resize: bottom | pass | pass | pass | pass | pass | pass | pass | pass |
| resize: top-left | pass | pass | pass | pass | pass | pass | pass | pass |
| resize: top-right | pass | pass | pass | pass | pass | pass | pass | pass |
| resize: bottom-left | pass | pass | pass | pass | pass | pass | pass | pass |
| resize: bottom-right | pass | pass | pass | pass | pass | pass | pass | pass |
| drag by the bar | pass | pass | pass | pass | pass | pass | pass | pass |
| double-click bar: maximise | pass | pass | pass | pass | pass | pass | pass | pass |
| border: gone when maximised | pass | pass | pass | pass | pass | pass | pass | pass |
| double-click bar: restore | pass | pass | pass | pass | pass | pass | pass | pass |
| button: maximise | pass | pass | pass | pass | pass | pass | pass | pass |
| button: maximise again restores | pass | pass | pass | pass | pass | pass | pass | pass |
| snap: left edge tiles half | pass | pass | pass | pass | pass | pass | - | - |
| snap: border kept when tiled | pass | pass | pass | pass | pass | pass | - | - |
| snap: drag off restores the size | pass | pass | pass | pass | pass | pass | - | - |
| snap: top edge maximises | pass | pass | pass | pass | pass | pass | - | - |
| super+drag in the page moves | pass | pass | FAIL | FAIL | - | - | - | - |
| super+middle-drag resizes | pass | pass | FAIL | FAIL | - | - | - | - |
| super+left tiles | pass | pass | pass | pass | - | - | - | - |
| super+up maximises | pass | pass | pass | pass | - | - | - | - |
| super+down restores | pass | pass | pass | pass | - | - | - | - |
| control: super+drag moves a plain GTK window | pass | pass | pass | pass | - | - | - | - |
| button: minimise | pass | pass | pass | pass | pass | pass | pass | pass |
| button: close | pass | pass | pass | pass | pass | pass | pass | pass |
| alt+drag in the page moves | - | - | - | - | pass | pass | pass | pass |
| alt+right-drag resizes | - | - | - | - | pass | pass | pass | pass |
| control: alt+drag moves a plain GTK window | - | - | - | - | pass | pass | pass | pass |
| snap: drag to a screen edge | - | - | - | - | - | - | n/a | n/a |

## Start window, restored size and 1.5 scale

| Setup | Window | Page (CSS px) |
|---|---|---|
| GNOME Wayland 1x, first launch | 1100x**837** (asked for 1100x800) | 1100x837 |
| GNOME X11, xfwm4, openbox 1x | 1100x800 | 1100x800 |
| GNOME Wayland, relaunch after closing at 1000x600 | 1000x**637**, then 1000x**674** | |
| GNOME X11, relaunch after closing at 1000x600 | 1000x600 at the same place, twice | |
| GNOME Wayland 1.5 (fractional), app on Wayland or Xwayland | 1280x688 (the whole work area of a 1280x720 logical screen) | 1280x688 |
| Real X11 with `Xft.dpi: 144` (openbox) | 1100x800 device px | **733x533**, devicePixelRatio 1.5 |

GNOME Wayland at 1.5: the logical screen is 1280x720, so the requested 1100x837 does not fit the 1280x688 work area in height, and Mutter opened it maximised (`max` 3 in `results/s15-*.json`). That Mutter's auto-maximise did it is an inference. devicePixelRatio 2 on the Wayland run is WebKitGTK rendering at the next integer scale, with Mutter scaling down.

The `dark` field in the "initial window" rows is the system `prefers-color-scheme`, which stays false here (no portal). Dark runs set the app's own theme, and `bg` shows it took effect.

The X11 1.5 size: GTK3 has no fractional window scale on X11, so the app's 1100x800 is taken as device pixels while WebKit zooms the page by 1.5. The window is then 2/3 of the intended size. KWin's "X11 apps scale themselves" gave the same 733x533 in 065.

## Failures

1. **GNOME Wayland: the window is 37px taller than asked and grows by 37px on every launch.** The extra 37px is most likely the empty client-side title bar tao sets, counted in the height that is saved and then added again (inferred from the numbers, not traced). Seen only on GNOME Wayland.
2. **GNOME X11: Super+drag and Super+middle-drag do nothing on the Lazuli window.** A plain GTK window in the same session moves. It is fixed for the life of a launch: 5 of 6 fresh sessions failed (`--repeat-super`, `results/super/fresh-*.json`), and 6 of 6 when another window had been opened and closed first (`--control-first`, `results/super/control-first-*.json`). Cause not found. Super+Left, Super+Up, bar drag and edge resize all work.
3. **openbox (no compositor): the four rounded corners are black.** With a compositor (GNOME, xfwm4) they are transparent.
4. **Real X11 at 1.5: the window is 2/3 of the intended size** (table above).

Also seen: after Escape, DOM focus and its ring stay on the menu button (every run), because nothing held focus before the bar was entered (also seen in 065). The Escape row above only claims that keyboard navigation ended: Down then opens nothing. It is recorded as an observation, not a failure.

## Passes worth naming

Drag, all eight resize edges and corners, minimise, maximise and restore, close, double-click maximise, the 1px border (light and dark, kept when tiled, gone when maximised), and click, hover switch, Escape, Alt alone, Alt+F and F10 pass on all four desktops. Mutter and xfwm4 edge tiling and restore on drag-off pass. openbox has no edge tiling. No second title bar is drawn anywhere, and under Mutter the frame equals the buffer (no client-side shadow).

## Not covered

- Real GPU and real hardware input. Rendering is software (llvmpipe); no window manager behaviour depends on it in these rows.
- A full GNOME session (gnome-session, settings daemon, portals). Following the system theme was not measured for that reason; dark was set with the app's own theme setting.
- KWin has no X11 session on Plasma 6.8; KWin Wayland and Xwayland are covered by 065.

## Run it again

```sh
docker build -t lz070-gnome .plan/maps/alpha-build/assets/070-chrome-check
bun install && bun run --cwd apps/desktop build
docker run --rm --user $(id -u):$(id -g) -v $PWD:/src -v <target>:/target -v <cargo registry>:/opt/cargo/registry \
  -e CARGO_TARGET_DIR=/target -e HOME=/tmp -w /src lz070-gnome cargo build -p lazuli-desktop
.plan/maps/alpha-build/assets/070-chrome-check/run.sh <target>/debug <out>/gnome-wayland-light gnome-wayland light [flags]
python3 -I .plan/maps/alpha-build/assets/070-chrome-check/table.py <out>   # needs all eight <desktop>-<theme> runs
```

## Reuse for "Check the rounded window on real KWin and GNOME" (107)

The image and `drive.py` already cover its GNOME half: `border()` checks the four corner pixels against a magenta backdrop and the 1px edge, and `shot()` captures the composited screen with the shadow. For KWin, add `kwin-wayland` to the Dockerfile and a `kwin` target (start `kwin_wayland --virtual`, input and geometry as in `065-chrome-check/harness`). Real hardware GPU rendering is not reachable this way.
