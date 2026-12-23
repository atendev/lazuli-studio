---
type: task
blocked_by: []
assets: [verify-lazuli-report.md]
---

## Question

Why does dropping a file from the file manager onto the Project window, the start window or Keyboard Shortcuts navigate the page to `file:///...` in the v0.1.0 AppImage, when release-checklist row 28 expects nothing to happen?

## What is known

- Found by `verify-lazuli` (row 28), native Wayland. A real Dolphin window in the same private session; `dragged.md` dragged to the middle of each window with pointer events. A mid-drag screenshot shows the drag icon each time, so the drag was live.
- Project window: page URL `tauri://localhost/` becomes `file:///…/dragged.md` (167 characters of page text become 10). Start window: same. Keyboard Shortcuts: same. About: unchanged.
- Ticket 125 turned Tauri's drop handler off on every window so the Binder's in-page drag works. That lets the webview's own default (navigate to a dropped file) through. About may differ because it has no drop target or a different handler.
- Re-run: `run.sh <AppImage> dnd`.

## Done when

- [ ] A file dropped on any window of the app does nothing, in the `dnd` group of `verify-lazuli` (row 28).
