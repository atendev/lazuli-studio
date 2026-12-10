---
type: task
blocked_by: ["015"]
assets: []
claimed_by: wfm-alpha-build-master-1796896611
claimed_at: 2026-12-10T10:50:00Z
---

## Question

Show an open-failed message when a second launch of Lazuli cannot reopen its Project.

## Decisions used

- [IPC for Projects and windows](./012-ipc-project-and-windows.md): a failed launch reopen is returned once by `launch_report`.
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Several windows, single instance.

## Tests

- A mocked Playwright flow where `launch_report` returns a failed reopen shows the message once and not again after a reload.

## Done when

- [x] The start window reads `launch_report` on load and shows a designed open-failed message with the Project path and the reason.
- [x] **Done test:** the mocked Playwright flow above passes, and ticket 028's end-to-end suite covers it.

## Notes

Surfaced by ticket 012. Fold it into ticket 015's build if the screen work is small. The message wording follows `docs/needed-screens.md`.

Timing: wall 9m, active 9m, user 0s, wait 0s, blocked 0s | setup 8m, audit 44s (1 round) | tools 28 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 102k | cost $0.87 sonnet-5-5 + $0.01 haiku-5-5

## Answer

The start window already read `launch_report` and showed the Open failed dialog from ticket 015. The missing part was the second launch: `Shell::second_launch` stored a failed path but never told a loaded start window. It now sends `open-failed` to the start window `main` and focuses it, or, when only Project windows are open, stores the failure and creates a start window that reads `launch_report` on load. The load effect now keeps a drained report even when StrictMode cleans up its first pass. Tests: two shell tests, Vitest path and StrictMode cases, and the Playwright flow (shows once, not after a reload) with a new drain answer in the mock. Single-mode council (Claude seat), round 1, APPROVE 8, one minor declined (event lost if the start window is mid-load). Report: `assets/032-ui-open-failed-message-report.md`.
