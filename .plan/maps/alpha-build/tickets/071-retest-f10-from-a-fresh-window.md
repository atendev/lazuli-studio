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

- [x] F10 pressed once from a fresh window, with focus in the editor, is shown to open the menu bar in the built app, or is fixed with a test.

## Answer

Yes. F10 pressed once from a fresh Project window, with the caret in the editor, opens the in-app menu bar in the built app: the focus ring lands on File, Down opens the File menu, and a second F10 leaves the bar with focus back in the editor (typed text lands there). No app code needed a fix. [Check window chrome on GNOME, X11 and scaling](065-check-window-chrome-on-gnome-x11-and-scaling.md) saw identical shots because its F10 came after the bar already held a nav state, where F10 closes the bar, and its start window had no earlier focus to return to, so the ring stayed on Edit. That explanation fits the code and the shots but was not rerun in the start window. Added a Vitest browser test, "F10 while the bar holds focus leaves it, and the next F10 enters it again", in `apps/desktop/src/MenuBar.test.tsx`. It was not run locally (no WebKit here); CI runs it. Evidence and harness: `assets/071-f10-check/`. Checked under Xwayland with xdotool, not native Wayland key events.

Timing: wall 10m, active 10m, user 0s, wait 0s, blocked 0s | setup 6m, audit 3m (2 rounds) | tools 71 (11 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 142k | cost $1.84 sonnet-5-5 + $0.01 haiku-5-5
