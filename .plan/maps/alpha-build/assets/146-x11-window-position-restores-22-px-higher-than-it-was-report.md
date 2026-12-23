# Decision report: X11 window position restores 22 px higher than it was

## Cause

The app does not save the wrong y. In the reproduction, a window moved to (333, 222) was saved as y 222. On the next launch KWin put it at y 200, and the following quit saved 200. The harness read `state.json` after its relaunches, so it saw 200.

The virtual output is 1000 px tall and the window is 800 px tall. At y 222 it hangs 22 px off the bottom, and KWin pushes it back inside. A plain GTK3 window without Tauri does the same: `move(333, 222)` ends at y 200 when 800 px tall and stays at 222 when 600 px tall. The offset is neither a title bar (the window is undecorated) nor a frame extent (`_NET_FRAME_EXTENTS` is 0, 0, 0, 0).

## Decisions

| Question | Options | Choice | By |
|---|---|---|---|
| Change the app to force the saved spot past KWin? | Re-send the position after mapping; leave placement to the window manager | Leave it. The plain GTK window shows `move` after show is clamped too, and placement is the window manager's policy. | main thread |
| How should row 17 test the restore? | Keep (333, 222) and expect 200; move to a spot where the window fits | Move to (333, 137), which differs from the centred start (250, 100). | main thread |
| Should row 17 check the saved value? | Check only the relaunched window; also read `state.json` | Read `state.json` too, since "Done when" is about the saved y. | main thread |

## Verification

`run.sh <debug AppImage> window`: row 17 passes. (333, 137) was saved as (333, 137), came back three times, and a Wayland launch left the state byte-identical. Rows 16, 19 and 20 pass. Row 18 failed in the first run only because no `--release-dir` was given, so the raw binary was missing.

## Audit

Council, two seats (GPT out of quota: 17 Copilot credits). Round 2: APPROVE, claude 8, gemini 9.

Fixed (raised by both seats in round 1): a missing saved position crashed the row instead of failing it.

Declined:
- No row covers a saved position that hangs off an edge. Clamping is KWin's policy, and the feature notes record it.
- The frame-extent answer was measured only at scale 1. The ticket does not ask for more.
- The claude seat said no run showed y 222 saved. The first reproduction did (`saved [{'x': 333, 'y': 222}]`, relaunch at 200, then saved 200); the round 2 brief left it out.
- `saved == [moved]` assumes one Project in the data dir. The row creates that data dir itself.
