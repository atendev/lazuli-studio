# 107 rounded window on real KWin and GNOME (measured 2026-12-23 UTC)

Debug build of this branch, built in `lz070-gnome`. Nothing ran on the user's screen or session, nothing was installed on the host.

- **KWin**: `Dockerfile.kwin` (Arch, KWin 6.8.4; the host runs 6.8.2), virtual output, the host's render node, and a read-only copy of the user's `kwinrc`, `kdeglobals`, `kdedefaults`, KWin effects and Aurorae themes. Blur, translucency, wobbly windows and the geometry change effect are on, as the user has them. Scales 1, 1.75 and 2 are the ones in the user's output config. KWin's fresh output config replaces `vd.sh --scale` with 1, so `drive.py` applies the scale with `kscreen-doctor` and an `output scale` row checks it from the screenshot size. The ticket suggested adding `kwin-wayland` to the `lz070-gnome` image; that is Ubuntu 24.04 with KWin 5.27, so KWin has its own Arch image.
- **GNOME**: Shell 46, Wayland headless and X11 on the dummy Xorg driver.

`drive.py --look` opens the app over a striped backdrop and compares each shot with the backdrop alone.

| Config | Runs | Result |
|---|---|---|
| KWin Wayland, light and dark, scale 1, 1.75, 2 | 6 | 13/13 each |
| GNOME Wayland and X11, light and dark, scale 1 | 4 | 12/12 each |

The rows: the window, the tiled window and About each have rounded corners with sharp backdrop behind them, nothing drawn outside (no shadow, no blur), and the hairline; the maximised window has square corners and no hairline; the tiled window is at the left edge; on KWin, the output really is at the asked scale. Per-run values are in `results/look/`. A decorated control window in each session does change pixels outside its frame, so the probe can see a shadow. Pictures of the menu and of a drag are in `shots/107-look-sheet.png`: during a drag the user's translucency effect shows the whole window see-through, corners still round.

**Krohnkite** (the user's tiling script, `kwin.sh ... --krohnkite --scale=1.75`, light and dark): it loads and tiles, which also tiles the backdrop, so the pixel rows cannot judge it (7 pass, 6 fail for that reason). By eye (`shots/107-krohnkite-tiled.png`, light left, dark right) the tiled window keeps its rounded corners and the hairline.

**Xwayland**: in the KWin container the corners are black and red and blue are swapped (`shots/107-xwayland-container-artifact.png`). The same binary on the host's own virtual KWin (`xwayland-host.sh`, light theme, flat grey backdrop, so blur is not judged here) was compared with Wayland pixel by pixel: in Wayland, X11 and X11 without the DMABUF renderer, the four corner pixels of the window frame are the backdrop (128,128,128), a point 2 px outside is too, and the four edge pixels are identical: left and bottom (200,202,206), right (212,213,214), top (205,207,210). The pictures differ elsewhere inside the window (about 5,300 of 1.6 million pixels). So the black corners belong to the container; the cause is not traced (`shots/107-xwayland-host.png`).

Not covered: a physical panel (colour, subpixel rendering), and the About window under Xwayland.

## Run it again

```sh
docker build -t lz107-kwin -f Dockerfile.kwin .
./run.sh <target>/debug <fresh out dir> kwin light [--scale=1.75] [--krohnkite]
./run.sh <target>/debug <fresh out dir> gnome-wayland light --look
```
