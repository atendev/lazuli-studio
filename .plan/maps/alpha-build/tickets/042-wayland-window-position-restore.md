---
type: grilling
blocked_by: ["028"]
assets: ["../assets/042-wayland-window-position-restore-report.md"]
claimed_by: wfm-alpha-build-master-1796993785
claimed_at: 2026-12-11T12:58:00Z
---

## Question

On Wayland the app cannot read or set a window's position, so restore on reopen proves only the size there. Decide whether v0.1.0 accepts a size-only restore on Wayland, or adds a compositor-specific route.

## Decisions used

- [UI restore state](./026-ui-restore-state.md): position is stored in physical pixels and size in logical; only size is proven on Wayland.
- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Restore on reopen.

## Done when

- [x] A decision is recorded: size-only on Wayland (and the release checklist says so), or a named route with its cost.

## Notes

Surfaced by ticket 026. Probably "size-only"; take it after ticket 028 shows how the built app behaves on a real Wayland session.

## Answer

**Decision: v0.1.0 accepts a size-only restore on Wayland.** The compositor chooses where a reopened window appears. No compositor-specific route is added.

Why:

- `docs/v010-scope.md` ("Restore on reopen") lists window size, not position. Position was an extra that ticket 026 added. Size restore on Wayland was proven in 026's built-app relaunch on an isolated KWin Wayland session (seeded 1111x777, measured 1111x777).
- Tauri's tao uses GTK3: `Cargo.lock` has `gtk` and `gtk-sys` 0.19.0, whose repository is gtk-rs/gtk3-rs, and no `gtk4`. On Wayland GTK3 ignores `set_position` and no client API reads the real position, so the shell's `restore_position` (`apps/desktop/src-tauri/src/host.rs`) has no effect there.
- Routes ruled out, with their cost:
  - Forcing XWayland (`GDK_BACKEND=x11`) for everyone: every Wayland user loses native Wayland (blurry text at fractional scale, a different fcitx5 IME path) to win one feature.
  - A KWin script or D-Bus placement: KDE only, installs a script into the user's KWin, matches windows by title or app id; GNOME and wlroots compositors still get nothing.
  - A session-management protocol (xx/xdg-session-management): GTK3 is in maintenance and has no binding for it, and tao exposes nothing for it, so it needs a raw Wayland client beside the toolkit, and compositor support is uneven.
- Revisit after v0.1.0 if tao moves to GTK4 or GTK gains session-management support.

What stays: ticket 026's position code (`window_moved`, `restore_position`, `window_geometry::place` with its 9 unit tests) is kept. It works on Linux X11 sessions and under XWayland. Position on Windows and macOS is unverified: v0.1.0 ships Linux packages only, CI runs only core tests there, and the Xvfb smoke suite never asserts position.

Known flaw, surfaced as a task: on Wayland the shell still receives a move event at (0,0). 026's relaunch wrote `x: 0, y: 0` to `state.json` although the seed held no position, and position is stored only when set (`Option<WindowPosition>` in `crates/lazuli-core/src/app_state.rs`). So a Wayland run overwrites a real X11 position, and the next X11 run opens at a monitor's top-left: `window_geometry::place` returns the saved spot whenever `title_strip_visible` finds the title strip on a monitor, and (0,0) is on the main monitor. Harmless but visible; not a release blocker.

What ticket 030's release checklist must say (030 has not started and writes `docs/release-checklist.md`, so this ticket records the rows and the master passes them to 030):

1. **Wayland size restore.** On the Plasma Wayland session, with the window floating (Krohnkite off or the window set to float), resize a Project window, quit, relaunch. Pass: it reopens at the saved size. Record the display scale and the saved and measured sizes. Where the window appears is the compositor's choice, not a failure.
2. **X11 position path.** Launch with `GDK_BACKEND=x11`, move and resize the window, quit, relaunch with `GDK_BACKEND=x11`. Pass: same size and position. This is the only check of the position code.
3. **Known limitation.** "Window position is not restored on Wayland; the desktop places the window. Tiling compositors and tiling scripts set the size of tiled windows, so the saved size shows only on floating windows." A user-side tip, untested: KWin Window Rules can remember a window's position.

Excluded: the three compositor routes above; removing 026's position code (build tickets do not reopen decisions); a change to `docs/v010-scope.md` (it already lists size only); a separate fractional-scale row (ticket 030 may add one if it wants a guaranteed fractional pass).

Surfaced: **Skip window position on Wayland** (task, blocked by nothing, not a release blocker). Detect the real GDK backend, not the session type, so a forced `GDK_BACKEND=x11` run still saves position. Put the detection in a pure function the shell test can drive, and add a test that a move event on the Wayland backend leaves the stored position alone.

Timing: wall 4m, active 4m, user 0s, wait 0s, blocked 0s | grill 2m, audit 1m (2 rounds) | tools 37 (7 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 107k | cost $1.61 opus-5-5 + $0.01 haiku-5-5 + $0.12 sonnet-5-5
