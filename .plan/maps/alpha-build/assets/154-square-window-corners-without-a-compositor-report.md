# Decision report: Square window corners without a compositor

Auto mode, one implementer thread.

| Question | Options | Choice | Who |
|---|---|---|---|
| Square corners without a compositor? | keep black corners, square them, fake the corners | square them; the 1px hairline edge stays | implementer |
| How to detect | ask GDK `Screen::is_composited`, read the window manager's name | GDK, with `composited-changed` so turning compositing on or off applies to open windows | implementer |
| How to tell the page | command plus event, injected script, WebKit user style sheet | user style sheet setting `--lz-radius-window` to 0: no bindings, no page code, survives reloads | implementer |
| Window transparency | make opaque without a compositor, leave transparent | leave it; a square page covers the window, and compositing can return while it is open | implementer |
| Proof | unit test only, Docker on openbox and xfwm4 | both; `drive.py` now expects square corners on openbox and toggles xfwm4's compositor | implementer |
| `docs/v010-scope.md` still says corners are square (older than 074) | edit, leave | left, not this ticket | implementer |

## Results

Debug build in `ubuntu:24.04`: openbox light and dark 35 pass, 0 fail; xfwm4 light and dark 47 pass, 0 fail, including square after compositing stops and transparent after it returns. `cargo test -p lazuli-desktop`, clippy and fmt clean. GNOME and KWin always composite and were not re-run.

## Audit

Council in single mode (Claude seat only: Gemini weekly quota used up, Copilot credits 17). Round 1: claude 8 APPROVE.

Declined, both minor:
- `remove_all_style_sheets` would also remove a sheet added by someone else. Nothing else adds one, and removing a single sheet needs a newer webkit2gtk crate feature.
- The unit test only checks the token name. The GTK wiring is covered by the Docker runs.
