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

- [x] The smoke suite or the release checklist (ticket 030) covers: start window in both themes, New Project to the empty shell, an open failed dialog for a plain folder, and the About window.

## Notes

Surfaced by ticket 015. Fold it into ticket 028's smoke suite or ticket 030's manual checklist.

## Answer

New smoke spec `apps/desktop/tests/smoke/startwindow.spec.ts` (helpers in `startwindowPage.ts`) covers one app session: the start window's text, actions and empty recent list; light and dark theme (switched with `prefs_set`, the call the native Theme menu makes); the open failed dialog for a plain folder (real `project_open` rejection `NotAProject`, then the `open-failed` event; the folder is checked unchanged); the About page at `/about` with the version equal to the workspace `Cargo.toml` and `app_version`, in both themes; and New Project to the empty shell (Binder rows, "No Document open", theme repaint). It has not run in the built app on this host (no WebKit); CI's Linux job runs it. The real About window's size, title and focus go to the manual checklist in ticket 030. Decision report: [assets/036-manual-check-start-window-and-about-report.md](../assets/036-manual-check-start-window-and-about-report.md).

Timing: wall 6m, active 6m, user 0s, wait 0s, blocked 0s | implement 3m, audit 1m (1 round) | tools 65 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 143k | cost $2.30 sonnet-5-5 + $0.01 haiku-5-5
