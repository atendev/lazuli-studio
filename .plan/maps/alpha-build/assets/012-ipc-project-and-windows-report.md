# Ticket 012 decision report: IPC for Projects and windows

Audit: single-mode (claude seat, haiku). Gemini skipped (weekly quota used up). GPT skipped (Copilot credits 18, under 20). Round 1 APPROVE 8, round 2 APPROVE 8. The council ran with one seat, so there was no cross-check; every round-1 problem was fixed or rebutted, and only a nit was declined.

## Decisions

| # | Question | Options | Choice | Who |
|---|---|---|---|---|
| 1 | How do core types reach specta? | specta derives in `lazuli-core`; or DTO mirror in the shell | DTO mirror in `src/dto.rs`; core stays Tauri-free and specta-free. Tickets 008 and 009 edit core in parallel, so this avoids conflicts. Cost: commands return `Result<T, CoreErrorDto>`, and `extra` keys are dropped from the DTOs | implementer |
| 2 | Where does the logic live? | in the `#[tauri::command]` fns; or a `Shell` behind `WindowHost` and `Outbox` traits | `Shell` with traits, `host.rs` is the thin Tauri side. Tests drive `Shell` with a recording fake, no window needed | implementer |
| 3 | What does closing a window do to the open list? | forget it always; or keep it | A closed window is forgotten. Quit, and closing the last window, keep the open list so it reopens next launch | implementer |
| 4 | How is a failed launch reopen reported? | drop silently; keep in list; report once | The Project is dropped from the open list and returned once by `launch_report` for the UI | implementer |
| 5 | Window size | save live; save on close | Tracked on resize, saved on close | implementer |
| 6 | Window labels | config windows; runtime windows | No config windows; `main` is the start window, `project-N` per Project. Capability covers both | implementer |
| 7 | Result of `project_open/create` | plain view; enum | `OpenResultDto`: Opened, OpenedInNewWindow, AlreadyOpen. `Opened` boxes the view (clippy `large_enum_variant`) | implementer |
| 8 | Extra commands | none; add | `window_project` and `launch_report`, so a window can learn its Project and the launch failures | implementer |
| 9 | tauri-specta phases | default; `disable_serde_phases` | `disable_serde_phases`, so the DTO shapes match the wire | implementer |
| 10 | Bindings check | trust; CI gate | New "bindings.ts is current" gate in `scripts/ci.ts` after nextest | implementer |
| 11 | Exit by a route other than `quit()` | ignore; hook it | `RunEvent::ExitRequested` calls `Shell::exit_requested`, so windows closing during exit stay in the open list. Found by the audit (round 1, problem 3). Test added | council seat, fixed by implementer |

## Audit ledger

| Round | Seat | Verdict | Problems |
|---|---|---|---|
| 1 | claude | APPROVE 8 | 1 minor: tests drive `Shell`, not the command fns. 2 minor: `CoreErrorDto` vs `CoreError` in the done list. 3 minor: no ExitRequested hook. 4 nit: `n as u32`. 5 nit: ThemeDto round trip |
| 2 | claude | APPROVE 8 | 1 minor: the new test only covers the ExitRequested order |

- 1 rebutted: command fns are one-line wrappers over a Tauri `Window`, which needs a running webview; the wiring is covered by the virtual-KWin done test.
- 2 rebutted: follows decision 1; same shape on the wire.
- 3 fixed (decision 11). 4 fixed (`dto::to_u32`, saturating).
- 5 declined: correct, only roundabout.
- Round 2 problem declined: the last-window path is already tested by `closing_the_last_window_quits_and_keeps_it_for_the_next_launch`.

## Evidence

- `LAZULI_BROWSER=chromium bun run ci` passes: fmt, clippy `-D warnings`, 236 nextest tests (22 in `tests/shell.rs`), bindings current, vitest, mocked Playwright (chromium). The tauri-driver smoke suite is skipped on this host (needs xvfb-run, WebKitWebDriver, tauri-driver).
- Done test on an isolated virtual KWin (`dbus-run-session`, own `XDG_*`, temp `LAZULI_DATA_DIR`, `GDK_BACKEND=x11` under `--xwayland`): `lazuli new` made Project "Book"; `lazuli-desktop <path>` showed one X window named "Book"; a second launch with the same path left one window and one `lazuli-desktop` process. The user's compositor was untouched.

## Surfaced

- Show an open-failed message for a failed second launch (needs UI, after the shell ticket 015).
- UI must call `window_project` and `launch_report` on load (note for 015).
