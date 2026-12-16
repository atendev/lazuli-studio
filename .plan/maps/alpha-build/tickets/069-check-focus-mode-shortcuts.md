---
type: task
blocked_by: ["062"]
assets: []
claimed_by: wfm-alpha-build-master-1797385425
claimed_at: 2026-12-16T01:46:00Z
---

## Question

In focus mode, do Ctrl+\ and a second F11 work? Fix them if they do not.

## What is known

- Found by [Custom title bar and window controls](061-custom-title-bar-and-window-controls.md): under `xdotool` in a virtual KWin neither fired. It may be a limit of that setup. 061 did not change the path and nobody investigated.
- Focus mode hides the native menu, which may also remove its accelerators. Unchecked.

## Done when

- [x] Both keys are shown to work in the built app, or are fixed with a test.

## Resolution

F11 and Ctrl+\ both work in focus mode in the built app. F11 enters, a second F11 leaves, a third enters; Ctrl+\ toggles the Binder while focus mode is on; typing still reaches the editor. [Custom title bar and window controls](061-custom-title-bar-and-window-controls.md) saw nothing fire because KWin's "Remote Control: xdotool" prompt blocks synthetic input in a private session. Setting `[Xwayland] XwaylandEisNoPrompt=true` in the private `kwinrc` removes it. No app code needed a fix. Two tests in `apps/desktop/src/App.test.tsx` now pin both keys (CI runs them; the browser runner could not start locally). Report: [assets/069-check-focus-mode-shortcuts-report.md](../assets/069-check-focus-mode-shortcuts-report.md).

Timing: wall 14m, active 13m, user 0s, wait 1m, blocked 0s | setup 50s, implement 11m, audit 2m (1 round) | tools 65 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 170k | cost $2.24 sonnet-5-5 + $0.01 haiku-5-5
