---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1796993785
claimed_at: 2026-12-11T13:33:00Z
---

## Question

On Wayland the window reports a move to (0,0), and the shell saves it, so a Wayland run overwrites a real X11 position. Skip saving window position when the real GDK backend is Wayland. Detect the backend in a pure function (not from the session type), so a forced `GDK_BACKEND=x11` run on a Wayland session still saves position, and add a shell test.

## Decisions used

- [Wayland window position restore](./042-wayland-window-position-restore.md): size-only on Wayland; the (0,0) record is not a release blocker but should not overwrite a saved X11 position.
- [UI restore state](./026-ui-restore-state.md): position is stored in physical pixels by `window_position_set`.

## Tests

- A pure-function test for the backend check, and a shell test that a Wayland move is not saved while an x11 move is.

## Done when

- [ ] A Wayland run leaves a saved position unchanged, and an x11 run still saves it.

## Notes

Surfaced by ticket 042. Not a release blocker.
