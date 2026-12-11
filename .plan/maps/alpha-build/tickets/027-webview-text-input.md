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

- [ ] The fix or workaround from the check is built into the app, and the packages ship what spellcheck needs (enchant or hunspell dictionaries, as the check decides).
- [ ] **Done test:** the check's own manual steps pass on the built app, run by the user on their desktop with fcitx5 and the result recorded in the ticket.
