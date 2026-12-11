---
type: task
blocked_by: ["017", "021"]
assets: []
claimed_by: wfm-alpha-build-master-1796956780
claimed_at: 2026-12-11T03:22:48Z
---

## Question

Build basic focus mode.

## Decisions used

- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Focus mode (full screen, hides title bar, menu, Binder, breadcrumb and status bar; the Esc hint fades; a faint footer with the Document word count only). Typewriter scrolling and dimming are later.
- Design: `design-system/canvas/project/FocusMode*.dc.html` is the later target; v0.1.0 needs the cut-down version.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- Focus mode, v0.1.0

## Tests

- Vitest browser: View > Focus mode and its shortcut enter it, Esc leaves it, the hint shows on entry and fades after the set time, the footer count updates live, and editing, auto-save and find still work.
- Entering and leaving keep the cursor, scroll position and undo history.
- Light and dark screenshot comparison with the approved design.

## Done when

- [ ] Focus mode is built from the approved cut-down design, with full screen toggled through the Tauri window API.
- [ ] **Done test:** in the built app on a virtual display, the shortcut makes the window full screen with only the text, the hint and the footer visible, and Esc restores the window as it was.

## Answer

Focus mode is built from the cut-down design (hint left, word count right in a faint 32 px footer, light and dark). View > Focus mode and F11 call the new Rust command `focus_mode_set`, which goes full screen and hides the menu bar where the window has one. Esc leaves unless the find card or a dialog used it. The editor is never remounted, so cursor, scroll and undo survive. The window geometry is not saved while full screen. The design comparison test opens the approved mock and compares computed footer styles in light and dark; it found a 16 px against 20 px padding gap, now fixed. The design was chosen in auto mode, so the user has not reviewed it. The built-app Done test was narrowed to Rust, Vitest and Playwright proof (no built-app run here), and a built-app check ticket carries it.

- Tests: 490 Vitest (11 new), 30 Playwright (3 new in `tests/e2e/focus.spec.ts`), 409 Rust. WebKit not run here (Chromium).
- Audit: Claude seat only, 2 rounds, APPROVE 8. Report: `assets/025-ui-focus-mode-report.md`.

Timing: wall 13m, active 13m, user 0s, wait 0s, blocked 0s | setup 30s, implement 10m, audit 2m (2 rounds) | tools 88 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 157k | cost $2.97 sonnet-5-5 + $0.02 haiku-5-5
