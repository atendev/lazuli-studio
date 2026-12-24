# Decision report: Super drag on GNOME X11

Auto mode, one implementer thread. Branch `t3/super-drag-gnome-x11`.

## Cause

tao 0.38.0 (`platform_impl/linux/window.rs`) calls `set_visible` before `set_decorated(false)`, so a window built visible maps while still decorated. On GNOME X11, Mutter then starts framing it (`_MUTTER_NEEDS_FRAME = 1`) although its Motif hints end up asking for no decorations, and that window never gets Super+drag. That Mutter drops its Super+button grabs in this path is inferred from behaviour. Mutter's source was not read (GitLab refused the fetch).

This is the same call order behind the GNOME Wayland window growth, and the same fix.

## Evidence

GNOME Shell 46 on a real Xorg with the dummy driver, debug builds, in the `lz070-gnome` container. No window opened on the user's desktop.

- Before: Super+drag and Super+middle-drag did nothing in 5 of 6 launches, then 3 of 3. Every failing launch whose window was dumped had `_MUTTER_NEEDS_FRAME`; the passing one did not. Unmapping and mapping a failing window again fixed it, 3 of 3.
- Plain GTK: undecorated before `show` passes. `show` then `set_decorated(False)` at once fails 8 of 8. Undecorating 500 ms later passes. This was a temporary probe in `drive.py`, not committed.
- After: 10 of 10 launches pass all 18 `--repeat-super` rows.
- Full check: GNOME X11 light 43/0, dark 43/0, GNOME Wayland 42/0, xfwm4 39/0, openbox 31/4. The four openbox failures are the black corners of ticket 154.
- The full check and the 10 launches ran before the two audit fixes (a doc comment and the harness window lookup). After them, GNOME X11 `--repeat-super` ran again: fixed build 18/0, old build 11/7.
- `cargo clippy -D warnings`, `cargo test -p lazuli-desktop` and `cargo fmt --check` pass in the container.

## Decisions

| Question | Options | Choice | Who |
|---|---|---|---|
| How to stop it | patch tao; unmap and map after build; build hidden then show | build hidden then show | implementer |
| The sibling branch `t3/gnome-wayland-window-title-bar-growth` already has this fix (e820ef8) | write our own; take its `host.rs` | take its `host.rs`, plus one comment line naming the X11 symptom | implementer, comment from the council |
| Which windows | main only; all three | all three (from e820ef8) | ticket 152 |
| Guard against a return | rely on the drag rows; also assert the cause | `drive.py` fails on GNOME X11 if the window has `_MUTTER_NEEDS_FRAME`. CI does not run it | implementer |

## Merge note

`host.rs` differs from e820ef8 only in the `open_window` doc comment. Merging both branches conflicts there. Take this branch's text.

## Audit

Council, two seats (GPT skipped: Copilot credits 17, at or under 20). Round 1: claude 8 APPROVE, gemini 8 APPROVE. Fixed: the doc comment now names the X11 cause, and the harness looks the window up by title, not by focus. Round 2: claude 8 APPROVE, gemini 9 APPROVE.

Declined (3): the Mutter step stays inferred (round 1); the harness comment states the grab loss as fact (round 2); `xprop -name` would read the wrong window if two shared a title, and the run has one (round 2).
