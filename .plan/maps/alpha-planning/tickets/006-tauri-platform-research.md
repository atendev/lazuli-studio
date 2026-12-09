---
type: research
blocked_by: []
assets: []
---

## Question

What do Tauri 2 and the Rust ecosystem give us for the v0.1.0 core and shell, and where are the traps?

## Done when

- [ ] Typed IPC between Rust and TypeScript (tauri-specta or alternatives), events for long work.
- [ ] Atomic file writes on Windows, macOS and Linux (temp file plus rename, `tempfile::persist`, Windows replace semantics).
- [ ] File watching (the `notify` crate): reliability per OS, telling our own writes from outside edits.
- [ ] WebKitGTK (Linux) and WebView2 / WKWebView differences that matter to a text editor: spellcheck, IME, font rendering, performance.
- [ ] Scaffolding a Tauri 2 + React + bun app in a Cargo workspace, Linux packaging (AppImage, .deb), and a CI matrix on GitHub Actions.
- [ ] Findings saved in `assets/006-tauri-platform.md` with sources.
