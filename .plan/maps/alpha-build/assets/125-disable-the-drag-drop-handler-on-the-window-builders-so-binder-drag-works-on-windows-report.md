# 125 report: disable the drag-drop handler on the window builders

Audit: single-mode (Claude seat only; Gemini and GPT out of quota). Round 1 APPROVE, 9/10. Minor problems declined: 3 (doc comment length, cargo check not run by the auditor (I ran it), checklist wording).

- Where to disable: one helper `page_window` in `host.rs` builds every window (start/Project via `create_window`, About, Shortcuts) with `.disable_drag_drop_handler()`. Only three builder sites existed. Chosen by implementer; a shared helper beats repeating the call.
- Rust test: none possible. The builder's drag flag is private and a window needs a live runtime. Coverage is the single helper plus the audit's check that no other builder exists and `tauri.conf.json` has `"windows": []`.
- Outside file drops: with the handler off the webview's default is to navigate to the file. Fix: `fileDropGuard.ts` adds document-level `dragover` and `drop` listeners that call `preventDefault` only when the drag carries `Files`, so in-page Binder drags are untouched. Called once from `main.tsx`, the single entry for all windows.
- Tests: `fileDropGuard.test.ts` (browser vitest) written but not run; no browser on this host. tsc, biome, cargo fmt, clippy -D warnings and cargo test (446 pass) are clean.
- Windows: unverified. Rows 27 and 28 added to `docs/release-checklist.md`.
- Not done: no WebKit, Playwright, smoke or Windows run; no GUI.
