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
