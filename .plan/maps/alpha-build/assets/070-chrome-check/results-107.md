# 107 rounded window on real KWin and GNOME (measured 2026-12-23 UTC)

Debug build of this branch, built in `lz070-gnome`. Nothing ran on the user's screen or session, nothing was installed on the host.

- **KWin**: `Dockerfile.kwin` (Arch, KWin 6.8.4; the host runs 6.8.2), virtual output, the host's render node, and a read-only copy of the user's `kwinrc`, `kdeglobals`, `kdedefaults`, KWin effects and Aurorae themes. Blur, translucency, wobbly windows and the geometry change effect are on, as the user has them. Scales 1, 1.75 and 2 are the ones in the user's output config.
- **GNOME**: Shell 46, Wayland headless and X11 on the dummy Xorg driver.

`drive.py --look` opens the app over a striped backdrop and compares each shot with the backdrop alone.

| Config | Runs | Result |
|---|---|---|
| KWin Wayland, light and dark, scale 1, 1.75, 2 | 6 | 11/11 each |
| GNOME Wayland and X11, light and dark | 4 | 11/11 each |

The 11 rows: the window, the tiled window and About each have rounded corners with sharp backdrop behind them, nothing drawn outside (no shadow, no blur), and the hairline; the maximised window has square corners and no hairline. Per-run values are in `results/look/`. A decorated control window in each session does change pixels outside its frame, so the probe can see a shadow. Pictures of the menu and of a drag are in `shots/107-look-sheet.png`: during a drag the user's translucency effect shows the whole window see-through, corners still round.

**Krohnkite** (the user's tiling script, `kwin.sh ... --krohnkite`): it loads and tiles, which also tiles the backdrop, so the pixel rows cannot judge it. By eye (`shots/107-krohnkite-tiled.png`) the tiled window keeps its rounded corners and the hairline.

**Xwayland**: in the KWin container the corners are black and red and blue are swapped (`shots/107-xwayland-container-artifact.png`). The same binary on the host's own virtual KWin (`xwayland-host.sh`, light theme) has transparent corners and the same pixel values as Wayland, with and without the DMABUF renderer (`shots/107-xwayland-host.png`). So it belongs to the container; the cause is not traced.

Not covered: a physical panel (colour, subpixel rendering), and the About window under Xwayland.

## Run it again

```sh
docker build -t lz107-kwin -f Dockerfile.kwin .
./run.sh <target>/debug <fresh out dir> kwin light [--scale=1.75] [--krohnkite]
./run.sh <target>/debug <fresh out dir> gnome-wayland light --look
```
