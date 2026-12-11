---
type: task
blocked_by: []
assets: []
---

## Question

Make spellcheck work in the AppImage. Found by release checklist row 1 (ticket 030) on a local Arch AppImage build: no red underlines at all, while the raw binary and the .deb underline correctly. IME works in the AppImage.

## Decisions used

- [Webview text input](./027-webview-text-input.md): the code turns spellcheck on, the .deb recommends `hunspell-en-us`, and the AppImage dictionary lookup was left open.
- [Release pipeline](./029-release-pipeline.md): the AppImage is built on `ubuntu-22.04` by tauri-action, and the install-check job runs only the smoke suite.

## What is known

- The AppImage bundles `libenchant-2.so.2` and WebKitGTK but not enchant's provider plugins (`enchant_hunspell.so`). A bundled `libenchant` looks for providers next to itself, so `enchant-lsmod-2 -list-dicts` against `Lazuli.AppDir/usr/lib` prints `no providers found!`.
- Putting `enchant_hunspell.so` in `AppDir/usr/lib/enchant-2/` fixes it on Arch: the host's `en_US` and `en_US-large` dictionaries are found again. The hunspell library (`libhunspell-1.7.so.0`) then has to come from the host or be bundled.
- Not known: where `enchant_hunspell.so` and `libhunspell` live on `ubuntu-22.04`, which is where the release AppImage is built; whether a clean machine without hunspell needs the library and an `en_US` dictionary bundled; how `appimage.files` in `tauri.conf.json` or a post-build step should add them.

## Tests

- A script test or CI step that unpacks the built AppImage and fails if `usr/lib/enchant-2/` holds no provider. Add it to the install-check job or to `scripts/`.
- The manual check: checklist row 1 and rows 9 on the built AppImage.

## Done when

- [ ] The AppImage built by the release workflow contains an enchant hunspell provider and what it needs, and a check fails the build when it is missing.
- [ ] **Done test:** checklist rows 1 to 3 pass in the AppImage on Arch, with `hunspell-en_us` installed. Row 9 records what happens without it.
