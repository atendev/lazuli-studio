# 006 Tauri 2 platform research

Researched 2026-12-09. Each claim links to its source. Items marked "Inference" are my reading, not stated by the source.

## 1. Typed IPC (Rust to TypeScript)

- Tauri has three mechanisms. Commands are typed request/response. Events are "not type-safe", async only, JSON payloads. Channels are "the recommended mechanism for streaming data". [Calling Rust](https://v2.tauri.app/develop/calling-rust/)
- Events can be delivered out of order to async listeners; use channels for ordered, high-throughput delivery. [Calling Rust](https://v2.tauri.app/develop/calling-rust/)
- Args and returns go through serde JSON (camelCase keys by default). Large returns are slow as JSON; return `tauri::ipc::Response` for binary. [Calling Rust](https://v2.tauri.app/develop/calling-rust/)
- Async commands run off the main thread; sync commands run on the main thread unless `#[tauri::command(async)]`. Async commands cannot take borrowed args like `&str` or `State<'_, T>` unless they return `Result`. [Calling Rust](https://v2.tauri.app/develop/calling-rust/)
- Errors: a `Result` `Err` rejects the JS promise. A custom serializable error enum with a kind tag maps cleanly to TypeScript. [Calling Rust](https://v2.tauri.app/develop/calling-rust/)
- tauri-specta v2 generates TypeScript bindings from `#[tauri::command]` functions via `collect_commands!`. The README pins `tauri-specta = "=2.0.0-rc.30"` (features `derive`, `typescript`) with Tauri 2.13+. Events get generated types. [tauri-specta README](https://github.com/specta-rs/tauri-specta)
- The release page lists only release candidates; latest shown is v2.0.0-rc.30, no stable 2.0.0 visible. [tauri-specta releases](https://github.com/specta-rs/tauri-specta/releases)
- The README documents channel support only in its Tauri v3 (experimental) section. For v2, channel typing is not documented. [tauri-specta README](https://github.com/specta-rs/tauri-specta)
- Inference: plan on tauri-specta for commands and events, pinned with `=`. For long work, use a Channel with a hand-typed (or specta-derived) payload enum, and verify channel typing in a spike.

## 2. Atomic file writes

- `NamedTempFile::persist(path)`: "If a file exists at the target path, persist will atomically replace it." Contents and directory are not fsynced by persist, so durability is not guaranteed on return. [tempfile docs](https://docs.rs/tempfile/latest/tempfile/struct.NamedTempFile.html)
- Temp files "cannot be persisted across filesystems", so create the temp with `NamedTempFile::new_in(target_dir)`. On Linux the default temp dir may be cleaned by systemd tmpfiles. [tempfile docs](https://docs.rs/tempfile/latest/tempfile/struct.NamedTempFile.html)
- `persist_noclobber` is not guaranteed atomic on all platforms and can leave two hard links after a crash. Avoid it for saves. [tempfile docs](https://docs.rs/tempfile/latest/tempfile/struct.NamedTempFile.html)
- Windows implementation: `persist` calls `MoveFileExW` with `MOVEFILE_REPLACE_EXISTING` (after clearing the temporary attribute). [tempfile windows.rs](https://github.com/Stebalien/tempfile/blob/master/src/file/imp/windows.rs)
- `MoveFileExW` docs: with `MOVEFILE_REPLACE_EXISTING` it replaces the target contents; if the target is an existing directory, an error is reported; `MOVEFILE_WRITE_THROUGH` flushes a copy-based move. The page does not use the word "atomic" for same-volume replace. [MoveFileExW](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexw)
- Inference: on Windows the replace can fail if another process (Obsidian, antivirus, indexer) holds the target open without delete sharing. Plan retry-with-backoff on `PermissionDenied` and surface a clear error. This is not stated in the sources above; spike it.
- For durability, call `file.sync_all()` on the temp before `persist`, and fsync the parent dir on Unix. Inference: the tempfile docs say persist does not sync, so this is on us.
- macOS and Linux use rename(2); I did not fetch the POSIX text. See Gaps.

## 3. File watching (notify)

- Current docs describe notify 9.0.0. [notify docs](https://docs.rs/notify/latest/notify/)
- Editors differ: some truncate, some replace. With inotify, a watch on a file follows the inode, so a replace can end events. Recommended: watch the parent directory non-recursively and filter by path, checking every path in each event. [notify docs, Known problems](https://docs.rs/notify/latest/notify/)
- inotify and kqueue end the watch on rename or delete; FSEvents and PollWatcher keep it. Watch the parent and recheck. [notify docs](https://docs.rs/notify/latest/notify/)
- Linux inotify has watch limits (raise with sysctl), and recursive watches count every entry. The Linux backend is "not fully reliable" on large directories (events may be missed). [notify docs](https://docs.rs/notify/latest/notify/)
- macOS FSEvents: stream roots capped at `floor(soft RLIMIT_NOFILE / 12)`. `std::fs::copy` on APFS can emit metadata events; filter `MODIFY_META`. Register many paths in one `update_paths`. [notify docs](https://docs.rs/notify/latest/notify/)
- Network mounts (NFS) may emit nothing; PollWatcher default interval is 30 s. WSL2 `/mnt/c` may not report Windows-side changes. [notify docs](https://docs.rs/notify/latest/notify/)
- `notify-debouncer-full` 0.8.0 targets notify 9.0.0. It stitches rename from/to events, coalesces duplicate create/modify, and uses file IDs on macOS and Windows. Notify's known problems still apply. [notify-debouncer-full docs](https://docs.rs/notify-debouncer-full/latest/notify_debouncer_full/)
- Telling our own writes from outside edits: not covered by notify's docs. Inference: keep a per-path record of (content hash, mtime) from our last write; on an event, re-read and compare the hash. Ignore if equal; otherwise treat as external. A hash compare is more robust than timing windows because atomic writes produce rename, create and modify bursts that vary per OS. Needs a spike on all three OSes.
- Obsidian edits arriving as atomic replace (temp then rename) are handled by the parent-directory watch advice above. I did not confirm Obsidian's exact save method from a primary source. See Gaps.

## 4. Webview differences

- Engines: Windows uses WebView2 (Chromium, self-updating); macOS uses WKWebView, updated only with OS updates; Linux uses webkit2gtk, version depends on the distro (Ubuntu 22.04 ships webkitgtk 2.36). [Webview versions](https://v2.tauri.app/reference/webview-versions/)
- Practical consequence (inference): the Linux and macOS webviews lag Chromium, so CSS/JS features need a feature-check against the oldest supported WebKitGTK, not against current Chrome.
- Linux graphics: on some systems (most often NVIDIA) WebKitGTK conflicts with the driver. Symptoms: blank window, flicker or crash on resize. Workarounds in order: kernel modesetting, `__NV_DISABLE_EXPLICIT_SYNC=1`, `WEBKIT_DISABLE_DMABUF_RENDERER=1`, `WEBKIT_DISABLE_COMPOSITING_MODE=1` (last resort). Set before webview creation; each trades performance, so do not ship unconditionally. [Linux graphics](https://v2.tauri.app/develop/debug/linux-graphics/)
- Scrolling lag: Tauri issue #6200 reports laggy, inertia-like scrolling in Linux AppImage builds only (dev and raw binary fine), still open; a commenter links a fix that disables the DMA-BUF renderer (the issue page does not confirm the cause). [tauri#6200](https://github.com/tauri-apps/tauri/issues/6200)
- Related WebKitGTK bugs exist for stutter and slow scrolling: [WebKit 256756](https://bugs.webkit.org/show_bug.cgi?id=256756), [WebKit 250988](https://bugs.webkit.org/show_bug.cgi?id=250988) (titles only, from search results; I did not read the threads).
- IME on WebKitGTK: [WebKit 218148](https://bugs.webkit.org/show_bug.cgi?id=218148) and [WebKit 279930](https://bugs.webkit.org/show_bug.cgi?id=279930) turned up in search (fcitx candidate window not following the cursor; dead-key composition failing, possibly a GtkIMContext issue). I did not open these bugs; titles and snippets only. No Tauri-specific IME source found.
- Spellcheck: no Tauri or wry doc found for a spellcheck setting. On Linux, WebKitGTK spellcheck depends on installed dictionaries (Enchant, Hunspell) per a GTK planning issue found in search ([GTK#3814](https://gitlab.gnome.org/GNOME/gtk/-/issues/3814), snippet only). A ProseMirror forum report says macOS webview spellcheck underlines did not appear while Safari worked ([thread](https://discuss.prosemirror.net/t/local-spell-check-in-macos-webview/8256)).
- Font rendering: no primary source gathered. See Gaps.
- Recommendation (inference): ship v0.1.0 with a hidden renderer-fallback switch on Linux, and add a manual test matrix (IME, spellcheck, long-document scroll) per OS.

## 5. Scaffolding, packaging, CI

- `create-tauri-app` offers bun and a React + TypeScript template: `bun create tauri-app`, then `bun install`, `bun tauri dev`. Manual route: `bun add -D @tauri-apps/cli@latest`, `bun tauri init`. Add `server.watch.ignored` for `src-tauri` in `vite.config.ts`. [Create a project](https://v2.tauri.app/start/create-project/)
- `src-tauri/` is a normal Cargo project and may be "a member of your Rust workspace". Key files: `Cargo.toml`, `build.rs`, `src/lib.rs`, `src/main.rs`, `tauri.conf.json`, `capabilities/`, `icons/`, `gen/`. [Project structure](https://v2.tauri.app/start/project-structure/)
- Planned layout (inference): `apps/desktop/src-tauri` as a workspace member depending on `crates/lazuli-core`; run the CLI from `apps/desktop`. `tauri.conf.json` frontend paths are relative to it; confirm in the spike.
- `bundle.targets` accepts `deb`, `rpm`, `appimage`, `pacman`, `msi`, `nsis`, `app`, `dmg`. Linux config has `bundle.linux.appimage` and `.deb` (depends, files, scripts). [Config reference](https://v2.tauri.app/reference/config/)
- .deb depends on `libwebkit2gtk-4.1-0` and `libgtk-3-0` (plus `libappindicator3-1` for tray). [Debian](https://v2.tauri.app/distribute/debian/)
- AppImage and .deb: build on the oldest base you support that still has WebKitGTK 4.1 (docs cite Ubuntu 22.04, Debian 12); a newer build host raises the minimum glibc. AppImage grows from 2-6 MB to 70+ MB. ARM AppImages cannot be cross-compiled; GitHub offers `ubuntu-22.04-arm` and `ubuntu-24.04-arm` runners. [AppImage](https://v2.tauri.app/distribute/appimage/)
- GUI apps on Linux/macOS do not inherit shell `$PATH`; docs recommend `fix-path-env-rs`. [AppImage](https://v2.tauri.app/distribute/appimage/)
- CI: official workflow uses a matrix of `macos-latest` (aarch64 and x86_64 targets), `ubuntu-22.04`, `ubuntu-22.04-arm` (public repos only), `windows-latest`. Linux deps: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf xdg-utils`. Uses `dtolnay/rust-toolchain@stable`, `swatinem/rust-cache@v2`, `tauri-apps/tauri-action@v1`. The example uses npm; bun is not covered, so add `oven-sh/setup-bun` yourself. [GitHub pipelines](https://v2.tauri.app/distribute/pipelines/github/)
- Rust cache workspace in the example is `./src-tauri -> target`; with a root Cargo workspace the target dir is at the repo root, so adjust (inference).

## Gaps

- POSIX `rename(2)` atomicity and fsync-of-directory durability: not fetched.
- Windows behaviour when another process (Obsidian, antivirus) holds the target open during replace: no primary source gathered; spike needed. `ReplaceFileW` was not evaluated as an alternative.
- How Obsidian saves files (atomic replace vs in-place): not confirmed.
- tauri-specta channel typing on Tauri v2, and whether a stable 2.0.0 exists: unverified.
- Webview spellcheck: no wry/Tauri option found for any OS; WebView2 and WKWebView behaviour not researched.
- IME on WebKitGTK and WKWebView: bug titles only; no Tauri-specific issue read; the WebKit bugs were not opened.
- Font rendering and text-editor performance (long documents) per webview: nothing from primary sources.
- Linux unsigned builds, AppImage vs .deb install behaviour on Arch: not researched.
- WebKitGTK bug threads (256756, 250988) were not read beyond titles.
