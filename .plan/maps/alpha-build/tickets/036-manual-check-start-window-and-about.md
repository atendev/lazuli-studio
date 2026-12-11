---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T08:30:00Z
---

## Question

Check the start window and the About window in the built app.

## Decisions used

- [UI shell and start](./015-ui-shell-and-start.md): the Done test asked for a manual check in the built app. The local host has no `xvfb-run`, WebKitWebDriver or `tauri-driver`, so it was not run.

## Tests

- The tauri-driver smoke suite (ticket 028) opens the start window, creates a Project in a temp folder, shows the window title, and opens About from Help.

## Done when

- [ ] The smoke suite or the release checklist (ticket 030) covers: start window in both themes, New Project to the empty shell, an open failed dialog for a plain folder, and the About window.

## Notes

Surfaced by ticket 015. Fold it into ticket 028's smoke suite or ticket 030's manual checklist.
