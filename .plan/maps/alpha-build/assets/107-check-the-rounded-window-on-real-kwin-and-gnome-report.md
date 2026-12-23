# Decision report: Check the rounded window on real KWin and GNOME

## Answer

The rounded window looks right on KWin 6.8 with a copy of the user's settings and on GNOME 46. No fix ticket is needed. Numbers and method are in [results-107.md](070-chrome-check/results-107.md).

The user's physical screen was not used, so colour and subpixel rendering on the real panel are not covered. About under Xwayland was not checked. Xwayland was compared in the light theme over flat grey, so blur was not judged there.

## Decisions

| Question | Options | Choice and reason | Who |
|---|---|---|---|
| Which KWin image | Add `kwin-wayland` to `lz070-gnome`, as the ticket suggested; a separate Arch image | Arch image. Ubuntu 24.04 has KWin 5.27 and the user runs 6.8. | implementer |
| How to get the user's KWin look | Use the live session; copy the settings | Effects, decoration and colours are copied read-only into the container. The user's session is off limits. | implementer |
| Tiling script | Always on; off by default | Off by default, `--krohnkite` turns it on, because it also tiles the backdrop. | implementer |
| How to judge shadow and blur | By eye; pixel rows against a backdrop | Striped backdrop compared with a baseline shot, plus a decorated control window that shows the probe can see a shadow. | implementer |
| Black corners under Xwayland in the container | File a fix ticket; test on the host's virtual KWin | Tested on the host's virtual KWin, where corners are transparent and edge pixels match Wayland. No app defect, no ticket. The cause in the container is not traced. | implementer |
| How to judge Krohnkite | Pixel rows; by eye | By eye, in light and dark at scale 1.75. | implementer |
| GNOME notification banners | Leave on; turn off | Off, because a banner reads as something drawn outside the window. | implementer |
| Scale on KWin (round 1) | Drop the 1.75 and 2 claim; apply the scale and rerun | `drive.py` now applies it with `kscreen-doctor` and checks it with an `output scale` row. KWin had replaced `vd.sh --scale` with 1. All KWin runs were redone. | both seats raised it, main thread fixed it |
| About hairline failing at 1.75 | App defect; probe bug | Probe bug. The hairline was at device column 1313 and Python rounded 1312.5 down. The probe now rounds halves up. | main thread |
| Proof that the tiled window tiled | Trust the shortcut; add a row | Added a row for the window being at the left edge. | gemini seat |

## Audit

Round 1: claude 6, gemini 6, both DISAPPROVE (the scale bug). Round 2: claude APPROVE 8, gemini APPROVE 9. The gpt seat was skipped, with 17 Copilot credits left.

Declined: the claude seat said the Krohnkite corners are too small to see in the full-screen sheet. I cropped and zoomed all four corners of the light 1.75 shot and they are rounded with the hairline. The crop is not committed. The dark shot was not zoomed.
