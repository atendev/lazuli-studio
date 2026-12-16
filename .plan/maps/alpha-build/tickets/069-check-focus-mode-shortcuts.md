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

- [ ] Both keys are shown to work in the built app, or are fixed with a test.
