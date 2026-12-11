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
