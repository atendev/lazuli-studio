---
type: task
blocked_by: []
assets: [verify-lazuli-report.md]
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T08:39:11Z
---

## Question

Why does dropping a file from the file manager onto the Project window, the start window or Keyboard Shortcuts navigate the page to `file:///...` in the v0.1.0 AppImage, when release-checklist row 28 expects nothing to happen?

## What is known

- Found by `verify-lazuli` (row 28), native Wayland. A real Dolphin window in the same private session; `dragged.md` dragged to the middle of each window with pointer events. A mid-drag screenshot shows the drag icon each time, so the drag was live.
- Four runs of the four-window flow (a real Dolphin window, the file dragged to the middle of each window, a live drag each time; an earlier Project-window-only run navigated too): run 1 the Project window, start window and Keyboard Shortcuts navigated, About did not; run 2 only Keyboard Shortcuts; run 3 all four; run 4 (the committed evidence) the Project window, start window and About, Keyboard Shortcuts unchanged. Every run had at least one window go from `tauri://localhost/…` to `file:///…/dragged.md` (page text 167 or 140 characters became 10), and each window did in at least one run. Which window navigates varies from drop to drop; that is itself worth explaining.
- Ticket 125 turned Tauri's drop handler off on every window so the Binder's in-page drag works. That lets the webview's own default (navigate to a dropped file) through.
- Re-run: `run.sh <AppImage> dnd`.

## Done when

- [ ] A file dropped on any window of the app does nothing, in the `dnd` group of `verify-lazuli` (row 28).
