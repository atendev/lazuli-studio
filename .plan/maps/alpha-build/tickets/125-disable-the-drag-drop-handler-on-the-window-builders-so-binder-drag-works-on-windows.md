---
type: task
blocked_by: []
assets: ["124-check-tauri-dragdropenabled-against-in-page-drag-and-drop-on-windows-report.md"]
claimed_by: wfm-alpha-build-master-1797499007
claimed_at: 2026-12-17T09:17Z
---

## Question

Can the window builders in `apps/desktop/src-tauri/src/host.rs` call `.disable_drag_drop_handler()` so the Binder's in-page drag and drop works on Windows?

## What is known

- Surfaced by [124](./124-check-tauri-dragdropenabled-against-in-page-drag-and-drop-on-windows.md): Tauri 2.13.0 and wry 0.58.2 replace the WebView2 drop target while `drag_drop_enabled` is true (the default), so in-page HTML5 drag fails on Windows. This was read from the crate source and docs, not run.
- Nothing in the frontend listens to `tauri://drag-*` events, so turning the handler off loses nothing. A file dropped from outside would then do whatever the webview does by default; check that it cannot navigate the window away.

## Done when

- [ ] Every window builder disables the drag-drop handler, with a Rust test or a note on why none is possible.
- [ ] A file dropped on a window does not replace the page, or the ticket says what happens.
- [ ] The Windows behaviour is stated as unverified here, with a row for the user's Windows check.
