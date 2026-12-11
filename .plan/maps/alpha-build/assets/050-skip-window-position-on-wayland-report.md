# 050 Skip window position on Wayland: decision report

Task ticket, built test-first in the shell. Council ran in auto mode, which resolved to single mode (gemini: weekly quota used up; gpt: Copilot credits 18 <= 20), one `haiku` claude seat.

## Decisions

| # | Question | Options | Choice | Made by | Audit |
|---|---|---|---|---|---|
| 1 | What the pure function reads | session type (`XDG_SESSION_TYPE`); `GDK_BACKEND`; the type name of GDK's default display | The display type name. `display_reports_position(Option<&str>) -> bool` is false when the name contains "Wayland". GDK reads `GDK_BACKEND` itself, so a forced x11 run on a Wayland session gives `GdkX11Display` and still saves | Implementer, from the ticket and the master's brief | Approved |
| 2 | Where the check bites | skip in `window_moved`; skip in `save_geometry`; skip restore too | `window_moved` returns early. The Entry's position is seeded from the saved state on open, so a skipped move leaves the saved position as it was at close. `restore_position` is untouched (a no-op on Wayland, per 042) | Implementer | Approved |
| 3 | How the shell learns the backend | read it inside the shell; pass a flag | `Shell::with_window_positions(bool)`, default true. `lib.rs` reads `gtk::gdk::Display::default()` once in setup. Tests inject the flag, so no display is needed | Implementer | Approved |
| 4 | Reading GDK needs the gtk crate | new dependency; go through tauri only | `gtk = "0.19"` as a Linux-only dependency. It is the version already in `Cargo.lock` (via tao), so only the lock's dependency list for `lazuli-desktop` grows by one line. Other platforms pass `None` | Implementer | Approved |
| 5 | What `None` means | no position; positions are real | Positions are real. `None` is Windows, macOS, or no display; only a Wayland display turns saving off | Implementer | Approved |

## Tests (written first, red before the change)

- Unit, `window_geometry.rs`: Wayland display is false; X11 display is true; `None` and a Quartz name are true.
- Shell, `tests/shell.rs`: an X11 run saves (-1200, 64); a following Wayland run is told (0, 0) and closes; the next launch hands the host (-1200, 64). A Wayland run with nothing saved leaves no position, so the next launch places nothing. The existing X11 test (`window_position_is_saved_and_handed_to_the_host_on_reopen`) still covers the save path.

## Gates

`cargo fmt --check` clean. `cargo test --workspace`: 415 passed, 0 failed. `cargo clippy -p lazuli-desktop --all-targets` clean. `bun run tsc` and `bun run biome ci` clean. Not run: a live Wayland or forced-x11 launch (see declined problem 2).

## Audit

Round 1: APPROVE 8 (single seat). Two minor problems, declined:

1. `gdk_display_type()` returns `None` if GDK has no default display, which then counts as "positions are real". Declined: tao creates the GTK display when the event loop is built, and `setup` runs inside that loop, so on Linux the display is present. A headless run has no window to move.
2. The GDK-to-shell wiring has no test; a forced `GDK_BACKEND=x11` run is not verified live. Declined: reading GDK needs a display, which the ticket asks the test not to need. The live check is ticket 042's `GDK_BACKEND=x11` position row, which ticket 030 owns.

COUNCIL APPROVE | round 1 single-mode auto (single) | claude 8 | gemini skipped | gpt skipped

## Gates skipped

- Commit gate question skipped by the master's brief (commit every time). CI (steps 6 and 7) skipped by the brief; the master runs CI on the merged batch.
- Rename of this chat to the ticket name was not attempted (child thread of the master).

## Note for ticket 030

The `GDK_BACKEND=x11` position row now also covers this ticket's wiring: on a Wayland session, a normal launch must leave `state.json`'s position unchanged after a move and quit, and a `GDK_BACKEND=x11` launch must still save it.
