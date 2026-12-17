---
type: task
blocked_by: []
assets: ["125-disable-the-drag-drop-handler-on-the-window-builders-so-binder-drag-works-on-windows-report.md", "124-check-tauri-dragdropenabled-against-in-page-drag-and-drop-on-windows-report.md"]
claimed_by: wfm-alpha-build-master-1797499007
claimed_at: 2026-12-17T09:17Z
---

## Question

Can the window builders in `apps/desktop/src-tauri/src/host.rs` call `.disable_drag_drop_handler()` so the Binder's in-page drag and drop works on Windows?

## What is known

- Surfaced by [124](./124-check-tauri-dragdropenabled-against-in-page-drag-and-drop-on-windows.md): Tauri 2.13.0 and wry 0.58.2 replace the WebView2 drop target while `drag_drop_enabled` is true (the default), so in-page HTML5 drag fails on Windows. This was read from the crate source and docs, not run.
- Nothing in the frontend listens to `tauri://drag-*` events, so turning the handler off loses nothing. A file dropped from outside would then do whatever the webview does by default; check that it cannot navigate the window away.

## Done when

- [x] Every window builder disables the drag-drop handler, with a Rust test or a note on why none is possible.
- [x] A file dropped on a window does not replace the page, or the ticket says what happens.
- [x] The Windows behaviour is stated as unverified here, with a row for the user's Windows check.

## Answer

Yes. `host.rs` now builds every window (start, Project, About, Shortcuts) through one `page_window` helper that calls `.disable_drag_drop_handler()`. No Rust test is possible (the builder flag is private). A file dropped from outside would otherwise navigate the window, so `fileDropGuard.ts`, called from `main.tsx`, calls `preventDefault` on `dragover` and `drop` only for drags carrying `Files`; in-page Binder drags are left alone. Windows behaviour is unverified: rows 27 and 28 in `docs/release-checklist.md` are for the user's Windows check. The guard's browser test was written but not run (no browser here).

Timing: wall 6m, active 6m, user 0s, wait 0s, blocked 0s | setup 4m, audit 1m (1 round) | tools 18 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 83k | cost $0.70 sonnet-5-5
