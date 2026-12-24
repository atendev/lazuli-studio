# Decision report: Window grows by the title bar height on GNOME Wayland

Auto mode, one implementer thread. Branch `t3/gnome-wayland-window-title-bar-growth`.

## Cause

tao 0.38.0 (`platform_impl/linux/window.rs`) calls `set_visible` first and only then `set_decorated(false)` and, on Wayland, `set_titlebar(EventBox)`. So a window built visible maps while still decorated. A temporary probe under headless GNOME Shell 46 showed the window already mapped when `build()` returned, at 1152x889 (1100x800, 26px shadow each side, 37px more), then 1100x837 after Mutter configured it. That the 37px is GTK's own header bar is inferred from these numbers and the call order, not read from GTK source. KDE did not show it (observed). The likely reason, not checked, is that KWin offers server-side decorations, so GTK draws no header bar there.

Hiding the EventBox, zeroing it with CSS, `set_titlebar(None)` and a GTK `resize` after build did not fix it.

## Decisions

| Question | Options | Choice | Who |
|---|---|---|---|
| How to stop it | patch tao; strip the titlebar after build; subtract 37px when saving; build hidden then show | build hidden, then show (`open_window` in `host.rs`). No fork, no magic number | implementer |
| Which windows | Project and start only; all three | all three, About and Keyboard Shortcuts take the same builder path | implementer |
| Which platforms | all; Linux only | Linux only. Windows and macOS build as before (not run) | implementer, then council (both seats flagged an unconditional `show()`) |
| Sizes already saved too tall | migrate; leave | leave. v0.1.0 is unpublished | implementer |
| Regression check | none; assert in the 070 harness | `drive.py --relaunch` now fails unless both relaunches are 1000x600. CI does not run it | implementer |

## Checks

Debug build inside `lz070-gnome`, run in throwaway containers. No window opened on the user's desktop.

- GNOME Wayland: first launch 1100x800, page 1100x800; closed at 1000x600, two relaunches 1000x600. Full chrome check 42 pass, 0 fail.
- GNOME X11: full 42/0, relaunch 1000x600 twice. xfwm4: full 39/0, relaunch twice. openbox: relaunch twice.
- KWin Wayland (`--look`): 13 pass, 0 fail; one title bar in the screenshot.
- About 360x368 and Keyboard Shortcuts 420x578 on GNOME Wayland and xfwm4.
- GNOME Wayland at 1.5 scale: still maximised at 1280x688, since 800px does not fit that work area (as in 070).
- `cargo test -p lazuli-desktop` 103 pass, `clippy -D warnings` and `fmt --check` clean.

The full desktop matrix ran before the last edit, which only moved the non-Linux path. After it, the Rust checks and the GNOME Wayland relaunch were run again.

## Audit

Council, two seats (GPT skipped: Copilot credits 17, at or under 20). Round 1: claude 9 APPROVE, gemini 8 APPROVE; both flagged `show()` running off Linux, fixed. Round 2: claude 8 APPROVE, gemini 9 APPROVE.

Declined (2): the GTK cause is not traced in GTK source (stated above as inference); a size already saved too tall is not corrected.
