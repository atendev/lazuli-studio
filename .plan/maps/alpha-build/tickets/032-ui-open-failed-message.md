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

- [ ] The start window reads `launch_report` on load and shows a designed open-failed message with the Project path and the reason.
- [ ] **Done test:** the mocked Playwright flow above passes, and ticket 028's end-to-end suite covers it.

## Notes

Surfaced by ticket 012. Fold it into ticket 015's build if the screen work is small. The message wording follows `docs/needed-screens.md`.
