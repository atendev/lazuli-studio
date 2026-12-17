---
type: task
blocked_by: ["122"]
assets: ["118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview-report.md"]
claimed_by: wfm-alpha-build-master-1797499007
claimed_at: 2026-12-17T09:17Z
---

## Question

With drags starting on WebKitGTK, is the Binder drag ghost still undimmed and does a null `relatedTarget` on `dragleave` leave the drop line steady on the unmodified Binder?

## What is known

- [118](./118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview.md) measured the ghost on a harness with the focus redirect off: not dimmed. A null `relatedTarget` mid-drag with the pointer over the Binder was never seen, so that half is open.

## Done when

- [x] The ghost and the drop line are checked on the real, unmodified Binder, with a fix ticket if either fails.

## Answer

Ghost: not dimmed, on the Binder as it now stands. Null-leave: **not shown.** No null `relatedTarget` ever arrived mid-drag with the drop line visible, so whether the line holds through one is still open. No code changed. No fix ticket: neither half failed.

Setup: WebKitGTK `MiniBrowser` (`AppleWebKit/605.1.15 Version/60.5`) in an isolated virtual KWin, real mouse events from `xdotool`. The 118 harness page rendered the real `Binder` from this branch (after 122) with a fake api and stand-in parent, loaded without the `#nofocus` switch, so nothing is suppressed. Not the built Tauri app. `dragstart` fired in every drag from a Binder row: 2 of 2 in the shipped leave log, and in each ghost pass (visible in the PNGs' on-page logs). Earlier runs, not shipped, also started every drag (my claim only).

**Ghost: undimmed.** Four drags captured mid-drag (`123-harness-ghost-task.sh.txt`; the drop-time on-page log is in each PNG). Three are measured with `123-png-darkest.py.txt` (118's boxes, capture 1 geometry, Alpha dragged to the same spot); the fourth (Charlie, other spot) is not measured, and it ended in a real drop (a `MOVE` of Charlie to Research on the fake api, no state kept). Darkest text pixel per box:

| Capture | Normal ref | Dimmed ref (0.5) | Source row (dragging) | Ghost | Untouched row |
| --- | --- | --- | --- | --- | --- |
| `123-ghost-live-1.png` | 30 | 142 | 135 | 26 | 30 |
| `123-ghost-live-2.png` | 30 | 142 | 135 | 26 | 30 |
| `123-ghost-live-3.png` | 39 | 142 | 135 | 26 | 30 |

The source row reads as dimmed (135 against the 142 control) while the ghost reads as solid (26 against 30). Same numbers as 118's harness run. The normal ref reading 39 in capture 3 is not explained; it does not touch the ghost or source readings. One drop position only. The ghost is the browser's own drag image, so the dimmed source row is the only feedback the Binder adds.

**Null-leave: not shown.** Two passes (right pane, then out at the left edge); the raw log is `123-leave-run-raw-log.txt`, filtered with `123-leave-run-filter.sh.txt` into `123-leave-run-log.txt` (all in `assets/`). Every `dragleave` during the drag had a non-null `relatedTarget`. A null one came only as the last event of a drag. Right pane: `-dropline` on leaving, then `dragend`, then the null leave, so no line was up. Left edge: the line was already off (`-dropline` at 72,211) when the null leave landed at 12,269, so the run does not show the line surviving it either. Between rows the line toggled off and on within the same instant (a `+`/`-` pair, no visible gap in the log), and this run does not test steadiness beyond that. The ghost runs' raw logs were overwritten and are not shipped; their on-page logs are visible in the PNGs.

**Not run.** A null leave mid-drag with the line up: X11 input here ends the drag session about a second after the last movement, so a null leave always came with `dragend`. Also not run: the built Tauri app, macOS (WKWebView), Windows (WebView2), dark mode, long hover, auto-scroll, spring-open.

**Human check on a built app (Linux, macOS, Windows).** Drag a row over others: the ghost looks solid, the source row dims, the line follows the pointer without blinking. Drag out of the window and back: the line clears on leaving the Binder, and watch whether the line holds while a null leave fires over it (untested here).

See the [report](../assets/123-rerun-the-binder-drag-ghost-and-null-leave-check-once-drags-start-on-webkit-report.md).

Timing: wall 10m, active 10m, user 0s, wait 0s, blocked 0s | setup 10m | tools 38 (11 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 103k | cost $0.91 sonnet-5-5 + $0.02 haiku-5-5
