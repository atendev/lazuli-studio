---
type: task
blocked_by: ["017"]
assets: []
---

## Question

Make IME and spellcheck work in the Tauri window on Linux and package what spellcheck needs.

## Decisions used

- [IME and spellcheck check](../../alpha-planning/tickets/013-ime-and-spellcheck-check.md) is resolved. Its Answer decides what to re-enable in wry and WebKitGTK (runtime `set_enable_preedit(true)`, spellcheck on), which dictionaries to ship (hunspell, `.deb` depends on or recommends `hunspell-en-us`, AppImage untested), and the CodeMirror gap (its own Backspace and Enter handling clears spellcheck marks on the line).
- [Editor engine research](../../alpha-planning/tickets/001-editor-engine-research.md): Linux IME preedit is off in wry; [Editor feel prototype](../../alpha-planning/tickets/002-editor-feel-prototype.md): WebKitGTK spellcheck is off by default.
- [Testing and release](../../alpha-planning/tickets/009-testing-and-release.md): IME and spellcheck sit on the manual checklist.

## Tests

- What the Answer of the check settles. Add automated tests only where a tool can reach them (for example that the spellcheck setting is applied to the webview); the rest goes on `docs/release-checklist.md` in ticket 030.
- If the check found a gap with a workaround, a test proves the workaround is on.

## Done when

- [x] The fix or workaround from the check is built into the app, and the packages ship what spellcheck needs (enchant or hunspell dictionaries, as the check decides).
- [x] **Done test:** the check's own manual steps pass on the built app, run by the user on their desktop with fcitx5 and the result recorded in the ticket.

## Answer

Linux windows now turn on inline IME preedit and spellcheck at startup (`webview_input.rs`), the editor leaves Backspace, Delete and Enter to the browser on plain text (`nativeEditing.ts`), and the `.deb` recommends `hunspell-en-us`. Commit `a9b4bd3`.

- **Why a runtime setting:** wry turns preedit off and WebKitGTK ships spellcheck off. The check (planning 013) found both work once on. The languages come from `LC_ALL`, `LC_MESSAGES` or `LANG` (`de_DE.UTF-8` becomes `de_DE`), with `en_US` when unset or `C`.
- **Why the keys:** CodeMirror's own Backspace and Enter rewrite the line, and WebKit drops its spellcheck marks. The browser keeps them. CodeMirror still makes the edit at a line start or end (joining lines), in leading spaces, for a selection, on an indented line for Enter, and in a list (the list code runs first). Word and line deletions such as Mod-Backspace still go through CodeMirror and still clear the marks on that line; not covered here.
- **Packaging:** `Recommends: hunspell-en-us` was read back from the built `.deb`. A `Recommends` installs by default under apt, and an install without recommends has no dictionary and no underlines. The AppImage was not built or tested, so whether it finds the host's dictionaries is open.
- **Excluded:** a hard `Depends` on the dictionary (it would block installs on a system without that package); bundling dictionaries; handling the Mozc popup position (it showed correctly).

**Tests.** `nativeEditing.test.ts` (14) covers which key presses are left to the browser. `webview_input.rs` (3) covers the language choice. fmt, clippy, all Rust tests, tsc, Biome, 511 Vitest tests and 46 Playwright tests pass. The browser tests ran in Chromium because Playwright WebKit does not start on this machine, so CI is the first WebKit run. The webview setting itself is not reachable by a test here; the manual run covers it.

**Done test, run by the user on the built release app (KDE Wayland, fcitx5 with Mozc, `hunspell-en_us` installed):**
- `teh recieve wrold` and a space gives three underlines; Backspace keeps them; Enter keeps the ones on the line above. Pass.
- Mozc preedit inline, popup under the cursor, one clean commit of `日本語`, also inside `**bold**` and at the end of a heading, and Escape mid-composition leaves nothing. Pass.

**Left for ticket 030's checklist:** the steps above, plus an AppImage run on a machine with and without a dictionary, and a non-Japanese IME on a GNOME or X11 desktop.
