# Decision report: Check window chrome on GNOME and real X11

Auto mode, one implementer thread. No product code changed.

| Question | Options | Choice | Who |
|---|---|---|---|
| Where to get GNOME and a real X11 window manager | second machine, VM, containers | Docker: ubuntu:24.04 with GNOME Shell 46, Xorg on the dummy driver, xfwm4, openbox. It is the last common GNOME with an X11 session. Nothing installed on the host | implementer |
| Which binary | release package, host build, container build | debug build of this branch inside the container | implementer |
| Run a command the shell guard held (image build) | run, skip | run | user |
| Run a command the shell guard held (`rm -rf /run/systemd` inside the container, so GNOME Shell starts without logind) | run, skip | run | user |
| Which real X11 window managers | one, several | GNOME on X11, xfwm4 (composited), openbox (not composited) | implementer |
| How dark mode is set | system preference, app theme setting | app theme setting; system following needs portals the container lacks | implementer |
| Focus ring left on the menu button after Escape | failure, observation | observation, as in 065 | implementer |
| GNOME X11 Super+drag, which fails in some launches and not others | flaky harness, product failure | product failure: a plain GTK window moves in the same session | implementer |

## Surfaced tickets

- Stop the window growing by the title bar height on GNOME Wayland (task)
- Make Super+drag move and resize the window on GNOME X11 (task)
- Square the window corners where there is no compositor (task)
- Size X11 windows by the screen's DPI scale (task)

## Reuse for 107

The image and `drive.py` already check corners and the edge under GNOME (they pass on Wayland and X11). KWin needs `kwin-wayland` added to the image and a `kwin` target.

## Audit

Council, two seats (the GPT seat was skipped: Copilot credits 17, at or under 20). Round 1: claude 7 DISAPPROVE, gemini 8 APPROVE; every problem fixed. Round 2: claude 8 APPROVE, gemini 9 APPROVE. Declined: none.
