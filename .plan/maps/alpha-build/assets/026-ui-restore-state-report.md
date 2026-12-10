# Ticket 026: UI restore state, decision report

Branch `t3/ui-restore-window-state-b` (from `t3/ui-restore-window-state` at 49fd36a). Audit: Claude seat only (Gemini and GPT out of quota), 3 rounds, APPROVE 8.

## Decisions

| # | Question | Options | Choice | Made by | Verdict |
|---|---|---|---|---|---|
| 1 | Who answers `flush_request`? Nothing in the UI did before. | Handler in `restoreState.ts`; handler in `ProjectWindow`; leave to ticket 024 | `useRestoreState` answers it. It calls `controller.flush()` (ticket 017's `flush()`, the same hook as `beforeBinderAction()`) first, so a dirty Document is saved, then writes the whole state once, then sends `flush_done(token, ok)`. | Implementer | Approved, round 1 to 3 |
| 2 | A failed save at close | Silent `flush_done(token, true)`; `flush_done(token, false)` | `ok = false`. The shell (ticket 014) then stops the close or quit. The state is still written. The Save failed dialog and the `flush_timed_out` dialog belong to ticket 024. | Implementer | Approved, tested |
| 3 | Merge order in `RestoreSaver.flush(base)` | `{...base, ...pending}`; `{...pending, ...base}` | `{...pending, ...base}`. Found by the close-scroll test in audit round 2: a queued, older scroll beat the freshly sampled one, so a close could write a stale scroll. | Council seat (test it prompted) and implementer | Fixed, unit and close tests |
| 4 | Window position unit | Logical; physical | Position in physical pixels, size in logical. | Implementer (handoff) | Approved |
| 5 | Brief flash at the default position before the move on reopen | Hide the window until placed; accept | Accept. | Implementer (handoff) | Approved |
| 6 | Off-monitor position | Keep; reset | Pure function `window_geometry::place` resets a position whose title strip is on no monitor; ignores (-32000,-32000) minimised moves. 9 unit tests. | Implementer | Approved |
| 7 | Built-app Done test | Drive the built app; narrow | Narrowed. See below. | Implementer | Done |

## Audit

- Round 1: DISAPPROVE 6. Blocking: no UI test for scroll or expanded Folders sending the debounced save; no reopen test for scroll, expansion and width. Minor: scroll handler might not fire. Fixed with new tests; the minor was rebutted by the scrolling test (the handler fires).
- Round 2: DISAPPROVE 6. Blocking: the scroll test did not assert exactly one send or the scroll on close. Fixed (exact one call, exact payload, new close-scroll test, which found decision 3). Minor: reopen only asserted scrollTop above 0, now exactly 300.
- Round 3: APPROVE 8. Two minor problems declined: (1) `toHaveBeenCalledTimes(1)` in `waitFor` does not prove no second send follows. Declined: the debounce merges changes and the test asserts the exact payload; a second send would need a second change. (2) `{...pending, ...base}` lets an `undefined` in `base` overwrite a queued value. Declined: `base` is built with every key set (`openItem` is `null`, never `undefined`; cursor and scroll are spread only when a Document is open).

Local run: cargo nextest 407, Vitest (chromium) 108, Playwright 16, tsc, clippy, biome clean. Windows and macOS CI not run locally; tests use no `mv`/`sed`/`cp`, no timing-based assertions on settled states, geometry is a pure function.

## Built-app Done test (one bounded attempt)

Isolated KWin (`dbus-run-session kwin_wayland --virtual --socket wl-agent`, own XDG dirs, `timeout`-wrapped, own PID only killed; `pgrep -a kwin` afterwards showed only the user's compositor). I built `apps/desktop/dist` and the debug binary, created a Project with the CLI, seeded `state.json` (window 1111x777, Binder width 333, open Document, cursor, scroll) in a private `LAZULI_DATA_DIR` and launched the app on that Project. Screenshot: `assets/026-built-app-relaunch.png`.

- Window size restored: the window measures 1111x777.
- Binder width restored: the Binder column is about 333 wide.
- The app logged `flush_request` when the session was torn down, so the close path runs in the built binary.
- Document NOT reopened: the Binder lists the Document as `Chapter.md` and `kindOf` (`binderModel.ts`) treats a name with a `.md` extension as `other`, so `restoredDocument` returns null and the UI cleared `openItem`. The core hands the UI the Document name with `.md`; `docs/project-format.md` says the Binder shows the name without `.md` (line 49) but its example JSON (line 118) shows `Chapter 1.md`. Either the core must strip `.md` or `kindOf` must treat `md` as a Document. This also means no Document can be opened from a real Binder today. Surfaced as a bug ticket, not fixed here (the choice is a core or UI decision).
- Not driven: opening two Projects, scrolling, resizing, quitting and relaunching by input. xdotool cannot drive the built app and there is no tauri-driver run here. The Done test is narrowed to Rust, Vitest and Playwright proof plus the seeded relaunch above; the end-to-end run is ticket 028's.

Position was not checked on Wayland (a client cannot read or set it there); `state.json` stored `x: 0, y: 0` after the run. Wayland position handling is surfaced as a task.

## What tickets 018 and 022 must not duplicate

- The `flush_request` handler. Only `useRestoreState` in `restoreState.ts` listens to `events.flushRequest` and calls `flush_done`. A second listener would answer the same token twice and could send `ok = true` before a save finished.
- `restore_state_set` writes. Any new thing worth restoring goes through `saveState(patch)` from `useRestoreState`, so it joins the one 2 s debounce and the one close write. Do not call `commands.restoreStateSet` directly from another component.
- The Document flush before a close is `controller.flush()`; reuse it, do not add a second save path.

## Surfaced

- Bug: the Binder treats a `.md` Document name as `other`, so a real Project's Documents cannot be opened (see above). Blocks the built-app Done test and ticket 028.
- Task: Wayland window position (a client cannot read or set it); decide to keep size-only on Wayland or use a compositor protocol. Blocked by 028.
- Task: the built-app restore Done test, driven end to end (open two Projects, scroll, resize, quit, relaunch). Blocked by 028.
