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

## Answer

Cause: WebKitGTK offers a file dragged from Dolphin as `text/uri-list` and `text/html`, never `Files`. The guard shipped in v0.1.0 (`fileDropGuard.ts`) only looked for `Files`, so it never cancelled the drag and the webview's default loaded the file.

Variation: not tied to a window. In 20 logged drops on the released AppImage the compositor delivered the drop and the app finished the offer every time, whether or not the page then navigated (11 did, 9 did not), and the page got no DOM `drop` event. Twelve more drops with an 8 s wait navigated 10 times, so the misses are not slow loads. The choice is made inside WebKitGTK; the internal step is not established.

Fix: the guard treats `text/uri-list` like `Files`. Cancelling `dragover` is what stops the load here (12 of 12 on a fixed raw build, 12 of 12 on the released AppImage with the new guard injected, `dnd` row 28 pass on the raw build). A capture-phase `drop` handler keeps a delivered file away from CodeMirror, which would insert its contents; a web link still reaches the editor. That handler is covered only by WebKit tests, because no `drop` event arrives on this WebKitGTK. Windows is unverified, and no rebuilt AppImage was run.

Excluded: turning Tauri's drop handler back on (breaks Binder drag on Windows), and `dropEffect = "none"` (not needed).

Timing: wall 43m, active 40m, user 0s, wait 2m, blocked 0s | setup 24m, audit 5m (2 rounds), fix 13m | tools 58 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 182k | cost $1.62 sonnet-5-6 + $0.54 opus-5-5
