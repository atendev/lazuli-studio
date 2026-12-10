---
type: task
blocked_by: ["012", "013"]
assets: []
claimed_by: wfm-alpha-build-master-1796896611
claimed_at: 2026-12-10T09:58:00Z
---

## Question

Build the React app shell, the window layout, theme and zoom, the start screen with its dialogs, and the About window.

## Decisions used

- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Window, Settings and theme, Help > About.
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Parts (UI), `prefs_changed`, `project_open` failure kinds.
- Design: `design-system/` (tokens, components, layout). Dark mode is a first-class mode, not an afterthought.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- App window, v0.1.0
- Start screen
- New project dialog
- Open failed dialog
- About dialog

## Tests

- Vitest browser (WebKit) component tests: the start screen lists recent Projects and shows New project and Open project; each `open failed` kind (`NotAProject`, `Damaged`, `FormatTooNew`) shows its own wording; the New project dialog refuses a blocked name with the hint and enables Create for a good one.
- Theme: with `prefs.theme = System` the page follows `prefers-color-scheme`; Light and Dark override it; a `prefs_changed` event updates a second mounted window. Zoom changes the editor text size only and survives a reload.
- Playwright (mocked IPC): start screen to New project to the empty app window shell.
- A contrast check script runs the light and dark token pairs against 4.5:1 and fails below.

## Done when

- [ ] App window layout in React with the OS title bar kept: Binder column, breadcrumb strip, editor area, status bar. Panels are empty placeholders that the next tickets fill.
- [ ] Start screen, New project dialog, Open failed dialog and the About window (a small Tauri window loading the React route `/about`, opened from Help > About Lazuli) are built from the approved designs.
- [ ] Theme and zoom wiring from the View menu through `prefs_changed`.
- [ ] **Done test:** from the start screen a user creates a Project in a temp folder, the window title shows its name, the empty shell appears in both themes, and an `open failed` dialog appears for a plain folder (Playwright with mocked IPC, plus a manual check in the built app).

From 012: the UI must call `window_project` and `launch_report` on load. Ticket 032 adds the open-failed message for a failed second launch.

From 013: listen for `menu`, `new_project_requested`, `open_failed`, `project_attached` and `action_failed`, and build About and the New Project name dialog.

## Design status

Screens mock built (light row, dark row) and published as a private artifact for approval: https://claude.ai/artifact/5oEGGRUdyW1mwmYLqKUhbS (source `.plan/maps/alpha-build/assets/015-screens-mock.html`). Open choice: start screen option A (split, recommended) or B (centred). User approved on 2026-12-10: start screen option A, other four screens as drawn. The five rows in `docs/needed-screens.md` are now `done`.

## Resolution

Built the React app shell and the five screens as approved (start screen layout A). The main window shows the start screen or the empty shell (Binder, breadcrumb strip, editor area, status bar); `/about` shows the About content in a small Tauri window opened from Help > About Lazuli. Theme and zoom follow `prefs_get` and `prefs_changed` in every window. Tests: Vitest browser 49, Playwright mocked IPC 8, contrast script 12 plus a CI gate over 78 pairs. Audit: single seat (claude), round 1 DISAPPROVE 6, round 2 APPROVE 8. Not run: the manual check in the built app (no tauri-driver tools on this host). Report: [015-ui-shell-and-start-report.md](../assets/015-ui-shell-and-start-report.md).

Timing: wall 24m, active 20m, user 0s, wait 3m, blocked 0s | setup 34s, implement 20m, audit 2m (2 rounds) | tools 110 (6 subagent) | limits 0, compactions 0, handoffs 2 | ctx peak 149k | cost $4.30 sonnet-5-5 + $0.02 haiku-5-5
