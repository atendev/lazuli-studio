---
type: task
blocked_by: []
assets: [verify-lazuli-report.md]
---

## Question

Why does dropping a file from the file manager onto the Project window, the start window or Keyboard Shortcuts navigate the page to `file:///...` in the v0.1.0 AppImage, when release-checklist row 28 expects nothing to happen?

## What is known

- Found by `verify-lazuli` (row 28), native Wayland. A real Dolphin window in the same private session; `dragged.md` dragged to the middle of each window with pointer events. A mid-drag screenshot shows the drag icon each time, so the drag was live.
- First run: Project window, start window and Keyboard Shortcuts all went from `tauri://localhost/` to `file:///…/dragged.md` (167 characters of page text became 10); About stayed. Second run of the same flow: only Keyboard Shortcuts navigated, in both runs. So it does not happen on every drop, but it does happen, and Keyboard Shortcuts is the reliable one.
- Ticket 125 turned Tauri's drop handler off on every window so the Binder's in-page drag works. That lets the webview's own default (navigate to a dropped file) through. About may differ because it has no drop target or a different handler.
- Re-run: `run.sh <AppImage> dnd`.

## Done when

- [ ] A file dropped on any window of the app does nothing, in the `dnd` group of `verify-lazuli` (row 28).
