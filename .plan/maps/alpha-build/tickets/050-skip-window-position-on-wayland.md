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

## Answer

Done. The shell no longer records window moves when the real GDK backend is Wayland, so a Wayland run leaves a saved position unchanged and an x11 run still saves it.

- `window_geometry::display_reports_position(Option<&str>)` is a pure function over the type name of GDK's default display. It is false for a name containing "Wayland". GDK applies `GDK_BACKEND` itself, so a forced `GDK_BACKEND=x11` run on a Wayland session reports `GdkX11Display` and still saves. The session type is never read.
- `Shell::with_window_positions(bool)` (default true) makes `window_moved` return early. The window's saved position is the Entry's starting value, so skipping the move keeps it. `lib.rs` reads `gtk::gdk::Display::default()` once in setup; `gtk = "0.19"` is a Linux-only dependency at the version already in `Cargo.lock`. Other platforms pass `None`, which counts as real positions.
- Tests, written first: three unit tests for the function; two shell tests (an X11-saved position survives a Wayland run that reports (0, 0); a Wayland run with nothing saved saves nothing). Workspace: 415 tests pass; fmt, clippy, tsc and biome are clean.
- Not run: a live Wayland or forced-x11 launch. Ticket 030's `GDK_BACKEND=x11` position row covers it (see the report).
- Excluded: skipping `restore_position` on Wayland (a no-op there per 042); a session-type check.

Report: [050 report](../assets/050-skip-window-position-on-wayland-report.md)

Timing: wall 5m, active 5m, user 0s, wait 0s, blocked 0s | implement 4m, audit 35s (1 round) | tools 22 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 98k | cost $0.80 sonnet-5-5 + $0.01 haiku-5-5
