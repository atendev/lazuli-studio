---
type: research
blocked_by: []
assets: [006-tauri-platform.md]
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

## Answer

Findings: [assets/006-tauri-platform.md](../assets/006-tauri-platform.md). Facts the architecture and testing tickets rely on:

- IPC: tauri-specta gives typed commands, but it is still release-candidate only (rc.30), so pin the exact version. Channels are the documented way to stream progress.
- Atomic writes: write a temp file in the same folder and `persist` it. On Windows that is `MoveFileExW` with replace. `persist` does not fsync, so sync the file and its folder ourselves.
- Watching: an atomic replace ends an inotify watch on the file, so watch parent folders and filter by path. `notify-debouncer-full` 0.8 joins rename events. Telling our own writes apart (by content hash) is our design, not a library feature.
- Linux webview: NVIDIA and DMABUF rendering problems, and scroll lag that only shows up in AppImage builds (tauri#6200, open). Build the .deb and AppImage on Ubuntu 22.04 for glibc compatibility.
- Scaffolding: `create-tauri-app` supports bun. The official CI example uses npm, so the bun steps are ours to write.
- Open: IME, spellcheck and font rendering in each webview are not settled. The editor prototype checks them inside a real Tauri window on Linux.
