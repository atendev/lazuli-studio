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

- [x] The AppImage built by the release workflow contains an enchant hunspell provider and what it needs, and a check fails the build when it is missing.
- [x] **Done test:** checklist rows 1 to 3 pass in the AppImage on Arch, with `hunspell-en_us` installed. Row 9 records what happens without it.

## Answer

The AppImage now bundles enchant's hunspell provider and `libhunspell`, but not a dictionary (`b5bf3bf`). `scripts/appimage-spell.ts stage` runs as Tauri's `beforeBundleCommand`, and `bundle.linux.appimage.files` places the staged files.

Adding the provider alone would not have fixed releases. Ubuntu builds `libenchant` without relocation, so it reads providers only from `/usr/lib/x86_64-linux-gnu/enchant-2` on the host, whatever the bundle holds. The stage step rewrites that path in the bundled copy to `././/lib/enchant-2`, relative to `$APPDIR/usr`, the trick Tauri uses for WebKit. Arch's `libenchant` is relocatable and stays untouched.

The release workflow runs `appimage-spell.ts check` on the built AppImage and fails if the provider or `libhunspell` is missing, or `libenchant` still reads from the host.

**Checked.** A release build in an `ubuntu:22.04` container passed the check and listed `en_US` with the host's provider removed. The GitHub workflow itself has not run with this change. The user passed rows 1 to 3 on 2026-12-12 on the Arch AppImage, in light and dark.

**Without a dictionary** (row 9, hunspell dictionaries hidden with `bwrap`): no underlines, and the app otherwise opens. This answers the open question from [027](./027-webview-text-input.md): a machine needs a system hunspell dictionary for spellcheck.

Excluded: bundling a dictionary, and bundling the other enchant providers (aspell, hspell, nuspell, voikko).
