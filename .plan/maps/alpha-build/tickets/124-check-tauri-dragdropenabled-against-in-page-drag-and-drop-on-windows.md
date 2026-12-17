---
type: research
blocked_by: []
assets: ["118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview-report.md"]
claimed_by: wfm-alpha-build-master-1797496533
claimed_at: 2026-12-17T09:07Z
---

## Question

Does Tauri's `dragDropEnabled` (unset in `src-tauri`, so the default `true`) block in-page HTML5 drag and drop in the Binder on Windows?

## What is known

- Surfaced by [118](./118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview.md). That it blocks in-page drag on Windows is from memory and unverified. Check the Tauri 2 docs for the exact version in use.

## Done when

- [ ] The answer says whether the Binder drag works on Windows as built, and names the config change if not.

## Answer

No. As built, Binder HTML5 drag and drop does not work on Windows. Tauri 2.13.0 (wry 0.58.2) replaces WebView2's drop target with its own file-drop target whenever `drag_drop_enabled` is true (the default), and the docs say disabling it is required for HTML5 drag and drop on Windows. Read from the pinned crate source and docs, not run (Linux host).

Fix: call `.disable_drag_drop_handler()` on the `WebviewWindowBuilder` in `apps/desktop/src-tauri/src/host.rs` `create_window` (and optionally the About and Shortcuts builders). Nothing uses `tauri://drag-*` file-drop events, so nothing is lost. Details: [report](../assets/124-check-tauri-dragdropenabled-against-in-page-drag-and-drop-on-windows-report.md).

Timing: wall 43s, active 43s, user 0s, wait 0s, blocked 0s | research 37s | tools 6 (0 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 67k | cost $0.30 sonnet-5-5
