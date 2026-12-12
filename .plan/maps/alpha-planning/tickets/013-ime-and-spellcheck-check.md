---
type: prototype
blocked_by: ["002", "006"]
assets: []
---

## Question

The editor prototype could not check IME preedit or spellcheck headless. Does CodeMirror 6 in the Tauri window on a real Linux session handle IME input (fcitx5) and show spellcheck underlines, and what do Linux builds need to ship for dictionaries (enchant or hunspell)? The agent runs the prototype on a virtual display and the user tries input on their own desktop, or reports back from a localhost URL.

## Done when

- [x] IME preedit and commit work in the prototype on a real session, or the gap and a workaround are recorded.
- [x] Spellcheck underlines show, and the packaging needs for dictionaries are written down.

## Answer

Checked by the user on their own desktop (KDE Plasma on Wayland, fcitx5 with Mozc, WebKitGTK 2.54, `webkit2gtk-4.1`), running the 002 prototype built as a Tauri window. Japanese was the only IME tried.

**IME works.**
- With `LAZULI_PREEDIT=1` (the prototype's runtime re-enable of preedit) and **without** it, the preedit shows inline and underlined, the candidate popup sits under the cursor, and the commit lands once with no duplicates. So wry's `set_enable_preedit(false)` did not break IME on this desktop. The research gap (preedit off in wry, popup away from the cursor) did not reproduce here. GNOME, X11, iBus and other IMEs (Hangul, dead keys) are untested.
- The risky case from the engine research also passes: composing next to hidden Markdown markers (inside `**bold**`, at the end of a heading) commits in the right place, and Escape clears the preedit with nothing left behind.
- Decision for 027: keep the runtime `set_enable_preedit(true)` call on Linux. It is harmless on this desktop and covers the desktops where the research saw preedit missing. If a later desktop shows a problem with it, make it a setting.

**Spellcheck works once a dictionary is installed.**
- The earlier prototype run showed no underline only because the machine had no dictionary: enchant and its hunspell plugin were present, `hunspell-en_us` was not. After installing it, underlines show and the right-click menu offers suggestions.
- The prototype turns spellcheck on with `set_spell_checking_enabled(true)` and `set_spell_checking_languages(&["en_US"])`. Behaviour with no language set was not tested.

**Packaging need (inference, not yet built).** The Linux packages must give the user an enchant hunspell backend plus at least one hunspell dictionary. For the `.deb`, depend on or recommend `hunspell-en-us`. For the AppImage, the check did not cover whether the bundled WebKitGTK finds the host's dictionaries; ticket 027 must test that on the built package and decide whether to bundle `en_US` files. Other enchant backends (aspell, nuspell, voikko, hspell) are not needed.

**Gap found, with a workaround: CodeMirror loses the spellcheck marks on a line when its own keymap edits it.**
- Steps: type `teh recieve wrold` and a space (three underlines), then press Backspace. All marks on that line vanish; marks on other lines stay. Enter clears the marks on the line above.
- Ruled out by testing, one change at a time: WebKitGTK (the TipTap pane keeps its marks) and our live-preview decorations (still happens with them off).
- Cause confirmed: the marks stay when CodeMirror's default keymap is removed, so Backspace and Enter go through the browser. CodeMirror's own handling rewrites the line's text and WebKit drops its marks. Typed letters are native, so they are fine.
- Workaround direction for 027 and the editor tickets: drop Backspace, Delete and Enter from the CodeMirror keymap so the browser edits natively, or find a gentler way to apply those edits. Removing Enter's handling costs auto-indent and list continuation, so the editor tickets must decide which keys can go. 027's test proves the marks survive Backspace and Enter in the built app.

**Not in this check:** the manual checklist wording (ticket 030 takes the steps below as its IME and spellcheck rows).

Manual steps that passed, for `docs/release-checklist.md`: (1) Mozc, type `nihongo`, preedit inline and underlined; (2) Space shows the popup under the cursor; (3) Enter commits `日本語` once; (4) repeat inside `**bold**` and at the end of a heading; (5) Escape mid-composition leaves nothing; (6) type `teh recieve wrold`, three underlines, right-click gives suggestions; (7) Backspace and Enter keep the marks.
