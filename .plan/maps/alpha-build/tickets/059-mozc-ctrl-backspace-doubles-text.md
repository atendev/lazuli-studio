---
type: task
blocked_by: []
assets: [059-mozc-event-log.md, 059-ime-harness]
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

## Handoff

Branch `t3/mozc-ctrl-backspace-double-text`. No app code changed, no audit round run.

Done: bug reproduced with the v0.1.0 AppImage on a virtual KWin; cause in `assets/059-mozc-event-log.md`; repro scripts in `assets/059-ime-harness/`. Mozc's undo sends `delete_surrounding_text`, WebKitGTK never carries it out, and the word reopens beside the old copy.

Waiting on the user: which behaviour.
- B (recommended): the word turns back into an open composition, once, as in Kate and GTK.
- A: the whole word disappears.

Left, in order:
1. `tdd` in `apps/desktop/src`: when a composition that began after a Ctrl chord (keydown Control, then keydown Unidentified) equals the text right before it, delete that earlier copy. Cover plain, bold, heading; typing the same word twice must keep both.
2. Capture page events inside the app, then verify with the harness in a built AppImage.
3. Add a checklist row after row 7 in `docs/release-checklist.md`.
4. Council audit, report, user check of the AppImage.

Read first: the event log asset, `apps/desktop/src/nativeEditing.ts`, `apps/desktop/src/editorController.ts`.
