---
type: task
blocked_by: []
assets: ["079-apply-the-074-corners-window-edge-and-inputs-in-the-app-report.md"]
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T12:52:20Z
---

## Question

Does the rounded, transparent window look right on the user's real KWin settings and on GNOME (Mutter)?

## What is known

- [Apply the 074 corners, window edge and inputs in the app](079-apply-the-074-corners-window-edge-and-inputs-in-the-app.md) checked the debug binary only in an isolated virtual KWin on Wayland and X11: transparent rounded corners, the hairline edge, no shadow.
- Not checked: the user's real KWin (shadows and blur settings), GNOME/Mutter and other compositors. [Check window chrome on GNOME and real X11](070-check-window-chrome-on-gnome-and-real-x11.md) is open for the same machines and can be done together.

## Done when

- [ ] The user, or a run on a GNOME session, confirms the corners and edge, or a fix ticket exists for what looks wrong.
- [Ticket 070](070-check-window-chrome-on-gnome-and-real-x11.md) left a Docker image `lz070-gnome` and scripts in `assets/070-chrome-check/`. Reuse: add `kwin-wayland` to the image and a `kwin` target to `drive.py`.

## Handoff

Branch `t3/check-rounded-window-kwin-gnome` (HEAD; work in `8b4d3ba`, `abf3335`). Tag `wfm-alpha-build-107-1798015127`.

Done: build and check work. `drive.py --look` plus a `kwin` target; KWin Wayland light/dark at scale 1, 1.75, 2: 11/11 each; GNOME Wayland/X11 light/dark: 11/11 each; no fix ticket needed. Xwayland black corners and Krohnkite are explained in `assets/070-chrome-check/results-107.md`. Deslop run.

Left, in order:
1. `council-audit`, round 1 (no round used yet). Base `wayfinder/alpha-build-master`.
2. Decision report `assets/107-check-the-rounded-window-on-real-kwin-and-gnome-report.md`. Decisions to record: Arch image for KWin 6.8 (Ubuntu has only 5.27); effects and theme copied read-only, tiling scripts off by default; striped backdrop compared with a baseline; Xwayland judged on the host's virtual KWin; Krohnkite judged by eye; GNOME banners off.
3. `## Answer`, tick Done when, timing close, delete this section, commit `[skip ci]`, push, PR against `wayfinder/alpha-build-master`.
4. Decisions line for the master, no map.md edit.

Read first: `results-107.md`, `git diff wayfinder/alpha-build-master -- .plan/maps/alpha-build/assets/070-chrome-check/*.{py,sh}`.
