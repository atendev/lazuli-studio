# 035 Flush on SIGTERM and OS exit: decision report

## What was built
- `Shell::exit_request(code, windows_open) -> ExitDecision` (`shell.rs`). `code: Some(_)` (the shell's own exit) or no window left: `Proceed`. A system request (`code: None`) with windows open: `Deferred`; a thread runs `Shell::quit()` (the Quit flush), which exits through `host.exit()` once every window has saved.
- `lib.rs`: the `RunEvent::ExitRequested` handler calls it and `prevent_exit()` on `Deferred`.
- `signals.rs` (unix only, `signal-hook`): SIGTERM and SIGHUP call `Shell::quit()`.
- Tests (`tests/document.rs`): exit proceeds with no flush for shell-started exits and with no window; system request flushes then exits; late answer is waited for; no answer sends `flush_timed_out`, keeps the app up, and a later request succeeds; failed flush keeps the app up; (unix) a raised SIGTERM flushes then exits. 68 desktop tests pass, clippy clean.

## Platform coverage
| Platform | Covered how | Verified |
| --- | --- | --- |
| Linux, BSD | SIGTERM and SIGHUP via signal-hook; ExitRequested(None) | SIGTERM unit test, built app run |
| macOS | ExitRequested(None) (Dock Quit, logout) plus SIGTERM/SIGHUP | not run on macOS; SIGTERM test runs in macOS CI |
| Windows | ExitRequested(None) where tao delivers it for logout or shutdown | not run on Windows; best effort, no signal handler |

## Decisions
| # | Question | Options | Choice | By | Verdict |
| --- | --- | --- | --- | --- | --- |
| 1 | How does an OS exit run the flush? | New flush code, or reuse `Shell::quit` | Reuse `quit` so Quit, signals and OS exit share one path | Implementer | Accepted |
| 2 | What if the flush fails or times out on a signal or OS exit? | Exit anyway, or stay up like Quit | Stay up like Quit; the Save failed dialog shows and the next request retries | Implementer | Accepted |
| 3 | Which signals? | SIGTERM only, plus SIGHUP, plus SIGINT | SIGTERM and SIGHUP. SIGINT stays default so a dev Ctrl-C still kills the app | Implementer | Accepted |
| 4 | Last window closed gives ExitRequested(None) | Always defer, or let it through when no window is left | Let it through (`windows_open` false), because the windows already flushed on close and a deferred flush would wait on a destroyed window | Implementer | Accepted |
| 5 | Signal crate | signal-hook, signal-hook-registry directly, libc | signal-hook (`cfg(unix)` only dependency): safe iterator API, no handler-context code | Implementer | Accepted |
| 6 | Test the signal for real? | Mock it, or raise SIGTERM | `signal_hook::low_level::raise` in a test; the handler thread runs the real quit path | Implementer | Accepted |

## Built-app check
Debug app on an isolated KWin (`dbus-run-session kwin_wayland --virtual --socket wl-agent`, private XDG dirs, `timeout` wrapped), opened a Project and Document through the debug hook, then `kill -TERM` of that app PID only. The log shows `flush_request token=1` right after the signal, and the app stayed up past the 10 s timeout because the stub page never answers. Log: `assets/035-built-app-sigterm.txt`. `pgrep -a kwin` afterwards showed only the user's compositor.

Limit: no UI answers `flush_done` yet, so the "exit after a real answer" half is covered by the Rust tests only. Ticket 028 (end to end) can add it.

## Audit
Claude seat only (Gemini and GPT out of quota), round 1: APPROVE, 8. Declined (1 minor): if a window close is already flushing when the OS exit arrives, `quit()` returns false at once and the exit stays held until the next request. The in-flight close is already saving that window, and the next signal or OS request retries, so no data is at risk.
