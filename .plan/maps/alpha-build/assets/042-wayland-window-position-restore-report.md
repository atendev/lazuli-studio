# 042 Wayland window position restore: decision report

Grilling ticket, resolved in auto mode. Main thread wrote the questions and recommendations; a `sonnet` grilling subagent answered over two rounds. Council ran in auto mode, which resolved to single mode (gemini: weekly quota used up; gpt: Copilot credits 18 <= 20), one `haiku` claude seat. No code changed; the work is the ticket's `## Answer`.

## Evidence checked before deciding

- `docs/v010-scope.md:18` "Restore on reopen" lists window size, not position. `docs/project-format.md` example window holds width and height only.
- `apps/desktop/src-tauri/src/lib.rs` Resized stores logical size; Moved stores physical `(x, y)`. `host.rs` `restore_position` runs `window_geometry::place` then `set_position(PhysicalPosition)`.
- `crates/lazuli-core/src/app_state.rs`: position is `Option<WindowPosition>`, written only by `window_position_set`. 026's relaunch seeded no position yet stored `x: 0, y: 0`, so a Moved(0,0) reaches the shell on Wayland.
- `Cargo.lock`: `gtk`/`gtk-sys` 0.19.0 (gtk-rs/gtk3-rs), no `gtk4`.
- Ticket 026 report: size 1111x777 restored exactly on an isolated KWin Wayland session.

## Decisions

| # | Question | Options | Choice | Made by | Audit |
|---|---|---|---|---|---|
| 1 | What v0.1.0 does on Wayland | size-only; force XWayland; KWin script/D-Bus; session-management protocol | Size-only; compositor places the window; revisit if tao moves to GTK4 or GTK gains session management | Main thread recommendation, grilling subagent accepted (added revisit note) | Approved |
| 2 | The (0,0) position Wayland records | leave it; surface a task to skip it | Surface task "Skip window position on Wayland", not a release blocker | Grilling subagent (overrode recommendation "leave it": a Wayland run overwrites a real X11 position) | Approved |
| 3 | What ticket 030's checklist must say | size row + known limitation; plus GDK_BACKEND=x11 position row; nothing | Size row, X11 position row, known-limitation line with untested KWin Window Rules tip | Grilling subagent (picked the larger option: CI never asserts position) | Approved |
| 4 | Change docs now | none; add "position where allowed" to scope | None; scope already lists size only | Main thread recommendation, accepted | Approved |
| 5 | Keep 026's position code | keep; remove | Keep; Windows/macOS position stated as unverified | Raised by grilling subagent, main thread recommendation accepted | Approved |
| 6 | Fractional scale | record scale in the size row; separate row | Record scale and saved/measured sizes; a guaranteed fractional row is 030's call | Raised by grilling subagent, recommendation accepted | Approved |
| 7 | Tiling (Krohnkite) | float the window and note the limit; count tiled size as failure | Run the row floating; limitation names tiling compositors and scripts | Raised by grilling subagent, recommendation accepted | Approved |
| 8 | Shape of the surfaced task | as proposed; with changes | Detect the real GDK backend (not session type, so forced x11 still saves), pure function, shell test | Grilling subagent added the backend and pure-function points | Approved |

## Audit

- Round 1: APPROVE 8. Three minor problems, all fixed: Cargo.lock evidence for GTK3; `place`/`title_strip_visible` cited for the top-left claim; the checklist heading now says 030 owns `docs/release-checklist.md` and the master passes the rows on.
- Round 2: APPROVE 8. Three minor problems, declined:
  1. Checklist rows live in the ticket, not `docs/release-checklist.md`. Declined: that file is ticket 030's, which has not started; this ticket may not edit it, and the rows go to 030 through the master.
  2. "GTK3 is in maintenance" has no source. Declined: the claim that carries the cost is the Cargo.lock evidence (GTK3 bindings, no gtk4); the maintenance status is public record and changes nothing.
  3. "a monitor's top-left" should be the main monitor's, and the (0,0) event was not checked in files the seat read. Declined: (0,0) on the main monitor is what the sentence says; the (0,0) record is in 026's report line 35 and follows from the `Option` store.

COUNCIL APPROVE | round 2 single-mode auto (single) | claude 8 | gemini skipped | gpt skipped

## Gates skipped

- Commit gate question: skipped by the master's brief (commit every time). CI (steps 6 and 7) skipped by the brief; the master runs CI on the merged batch.

## Note for ticket 030

Add three rows from 042's Answer: Wayland size restore with the window floating (record scale and sizes), a `GDK_BACKEND=x11` position restore row, and the known limitation "Window position is not restored on Wayland; tiling compositors and scripts set tiled windows' size."
