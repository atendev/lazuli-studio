---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797214790
claimed_at: 2026-12-14T02:19:50Z
---

## Question

Ctrl+Backspace right after a Mozc commit doubles the text. Find the cause and fix it.

Found by the user on 2026-12-13 on the draft v0.1.0 AppImage (KDE Wayland, fcitx5 with Mozc). Must land before v0.1.0.

## Steps

1. Run rows 4 to 6 of `docs/release-checklist.md`: type `nihongo`, Space, Enter.
2. Hold Ctrl and press Backspace.

Expected (user): the whole word disappears. Actual: the kanji appears twice. It also happens inside `**bold**` and in headings.

## What is known

- Ctrl+Backspace on plain text goes through CodeMirror's `defaultKeymap` (`deleteGroupBackward`). `nativeEditing.ts` leaves only plain Backspace, Delete and Enter to the browser.
- Unverified guess: the Mozc keymap binds Ctrl+Backspace after a commit to its own undo, which asks the app to delete the committed text and reopens the composition. If the delete is not carried out, the text shows twice. Check this first: log `keydown`, `beforeinput` and composition events, and try the same keys in another app (Kate or a GTK text field).
- If the guess is right, the usual behaviour elsewhere is that the word turns back into an open composition, not that it disappears. Ask the user which they want before building.

Skills: `diagnosing-bugs`, then `tdd`.

## Done when

- [ ] The cause is shown by an event log from the real app, not guessed.
- [ ] After the steps above the text is never doubled, in plain text, bold and a heading, checked by the user in the built AppImage.
- [ ] Ctrl+Backspace with the IME off still deletes one word.
- [ ] A test covers the editor side where a tool can reach it, and `docs/release-checklist.md` has a row for the key.
