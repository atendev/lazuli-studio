# 124 report: Tauri dragDropEnabled vs in-page drag on Windows

Seat: single-mode (Claude only; Gemini and GPT out of quota).

## Evidence
Read from source, tauri 2.13.0 (matches `@tauri-apps/api` 2.13.0 and Cargo.lock), tauri-utils 2.11.0, wry 0.58.2, tauri-runtime-wry 2.13.0. Not run: this host is Linux, so Windows behaviour is read, not tested.

- tauri-utils `config.rs` `drag_drop_enabled` (default true): "Disabling it is required to use HTML5 drag and drop on the frontend on Windows since we replace the drag drop handler of WebView2." It maps to `WebviewBuilder::disable_drag_drop_handler`.
- tauri `webview/mod.rs` `disable_drag_drop_handler`: same sentence, "required to use HTML5 drag and drop APIs on the frontend on Windows".
- tauri-runtime-wry: when `drag_drop_handler_enabled` is true it calls wry `with_drag_drop_handler`.
- wry `webview2/drag_drop.rs`: with a handler, wry does `RevokeDragDrop` then `RegisterDragDrop` with its own `IDropTarget` on the WebView2 host window (and child windows), replacing WebView2's own drop target. That target only understands file drops (`CF_HDROP`), so an in-page HTML5 drag (text/custom MIME from a `draggable` row) never reaches the page's `dragover`/`drop`.
- Repo: `apps/desktop/src-tauri/tauri.conf.json` has `"windows": []`; all windows are built in `src-tauri/src/host.rs` (`WebviewWindowBuilder` at lines 184, 289, 312) and none calls `disable_drag_drop_handler()`. The frontend never listens to `tauri://drag-*` events (only generated in `bindings.ts`), so nothing uses file-drop.

## Answer
As built, Binder drag and drop does not work on Windows: `dragstart` may fire, but `dragover`/`drop` and the drop line never reach the page. Linux (WebKitGTK) and macOS are not affected by this switch (docs scope the requirement to Windows; not tested).

Fix: call `.disable_drag_drop_handler()` on the main window builder in `host.rs::create_window`. About and Shortcuts windows have no in-page drag; apply it there too only for consistency. Cost: no Tauri file-drop events (`tauri://drag-drop`), which nothing uses today. A future "drop a file to import" feature would need another route.

## Decisions
- Treated memory claim as confirmed by source (question, options: confirmed / not blocking / unclear; main thread chose confirmed; docs state it twice).
- Config change written as a surfaced ticket, not a code edit (research ticket rule).
- No research subagent used; the question took 9 calls.
- Audit: single-mode, Claude seat only (see ticket for verdict).
- Audit verdict: APPROVE, round 1, single-mode (claude seat, haiku), score 8/10. Declined 2 minor problems: (1) Binder drag mechanism unchecked, already covered by `BinderRows.tsx:198` (`draggable`) and `:202` (`onDragStart`), so it is HTML5; (2) Linux/macOS claim is docs-scoped and stated as untested.
