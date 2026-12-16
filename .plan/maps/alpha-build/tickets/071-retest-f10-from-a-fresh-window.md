---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797385425
claimed_at: 2026-12-16T03:35:40Z
---

## Question

Does F10 open the in-app menu bar from a fresh window in the built app?

## What is known

- [Check window chrome on GNOME, X11 and scaling](065-check-window-chrome-on-gnome-x11-and-scaling.md) found the F10 shots identical to the Escape shot in all four menu configs. The harness probably pressed F10 while the bar already held focus, where the code toggles the bar off.
- The private KWin needs `XwaylandEisNoPrompt=true` in its `kwinrc` for `xdotool` to work (see [Check focus mode shortcuts](069-check-focus-mode-shortcuts.md)).

## Done when

- [ ] F10 pressed once from a fresh window, with focus in the editor, is shown to open the menu bar in the built app, or is fixed with a test.
