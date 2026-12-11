---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796993785
claimed_at: 2026-12-11T12:58:00Z
---

## Question

Check focus mode in the built app: F11 and View > Focus mode make the window full screen with only the text, the Esc hint and the footer visible, Esc restores the window as it was, in light and dark, and the menu is hidden on Linux.

## Decisions used

- [UI focus mode](./025-ui-focus-mode.md): the built-app Done test was narrowed to Rust, Vitest and Playwright proof, because no tauri-driver runs on the build host.

## Tests

- The tauri-driver smoke suite (ticket 028) or the release checklist (ticket 030) enters focus mode, checks the visible parts and leaves with Esc.

## Done when

- [ ] The smoke suite or the release checklist covers the checks above.

## Notes

Surfaced by ticket 025. The Focus mode design was chosen in auto mode and the user has not reviewed it.

## Answer

`focus.spec.ts` in the smoke suite checks focus mode in the built app, and `focusPage.ts` holds its page-side helpers. It drives View > Focus mode through the `menu-chosen` event the native row sends, so the page's real hook and the real Rust `focus_mode_set` run, and it reads `plugin:window|is_fullscreen` for the Rust state. It checks that only the text, the Esc hint and the footer show, the hint fades, typing updates the footer count and the file, Esc restores the Binder, breadcrumb, status bar, text and caret, a second menu choice also leaves, and light and dark both pass. F11 is pressed for real and skips (pending, with a console line) if WebKitWebDriver's key never reaches the native accelerator. Not proven in the built app and now rows in ticket 030's scope: the native menu click and the real F11 key, the window filling the screen on a real window manager (Xvfb has none; `is_fullscreen` reads the stored request), and the menu bar hiding and returning (no command reads it). The spec has not run on WebKit here; its first real run is CI's Linux job. `tests/e2e/focusPage.spec.ts` proves the helpers on the mocked UI in Chromium.

- Tests: 43 Playwright (2 new), 23 scripts, tsc and biome ci clean. Smoke not run here.
- Audit: single mode, 2 rounds, APPROVE 8. Report: `assets/049-built-app-focus-mode-check-report.md`.

Timing: wall 5m, active 5m, user 0s, wait 0s, blocked 0s | implement 3m, audit 1m (2 rounds) | tools 37 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 138k | cost $1.44 sonnet-5-5 + $0.01 haiku-5-5
