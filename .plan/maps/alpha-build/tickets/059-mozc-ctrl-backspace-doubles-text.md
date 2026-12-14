---
type: task
blocked_by: []
assets: [059-mozc-event-log.md, 059-ime-harness, 059-mozc-ctrl-backspace-doubles-text-report.md]
claimed_by: wfm-alpha-build-master-1797214790
claimed_at: 2026-12-14T02:19:50Z
---

## Question

Ctrl+Backspace right after a Mozc commit doubles the text. Find the cause and fix it.

Found by the user on 2026-12-13 on the draft v0.1.0 AppImage (KDE Wayland, fcitx5 with Mozc). Must land before v0.1.0.

## Steps

1. Run rows 4 to 6 of `docs/release-checklist.md`: type `nihongo`, Space, Enter.
2. Hold Ctrl and press Backspace.

Expected: the word turns back into an open composition, shown once, as in Kate (the user chose this on 2026-12-13; it replaces "the whole word disappears"). Lazuli removes the old copy itself. Actual: the kanji appears twice. It also happens inside `**bold**` and in headings.

## What is known

- Ctrl+Backspace on plain text goes through CodeMirror's `defaultKeymap` (`deleteGroupBackward`). `nativeEditing.ts` leaves only plain Backspace, Delete and Enter to the browser.
- Unverified guess: the Mozc keymap binds Ctrl+Backspace after a commit to its own undo, which asks the app to delete the committed text and reopens the composition. If the delete is not carried out, the text shows twice. Check this first: log `keydown`, `beforeinput` and composition events, and try the same keys in another app (Kate or a GTK text field).
- If the guess is right, the usual behaviour elsewhere is that the word turns back into an open composition, not that it disappears. Ask the user which they want before building.

Skills: `diagnosing-bugs`, then `tdd`.

## Done when

- [x] The cause is shown by an event log from the real app, not guessed.
- [x] After the steps above the text is never doubled, in plain text, bold and a heading, checked by the user in the built AppImage.
- [x] Ctrl+Backspace with the IME off still deletes one word.
- [x] A test covers the editor side where a tool can reach it, and `docs/release-checklist.md` has a row for the key.

## Answer

WebKitGTK 2.54.2 never connects GTK's `delete-surrounding` signal, so Mozc's request to delete the committed word is dropped and the reopened composition shows it a second time ([event log](../assets/059-mozc-event-log.md)). The user chose that the word turns back into an open composition, as in Kate.

`apps/desktop/src/imeUndo.ts` removes the old copy in `compositionupdate`, only while Control is down, when the composition is exactly the last committed text and that text sits right before the caret. It listens on the content element because CodeMirror skips key events during a composition. Checklist row 7a covers the key.

Excluded: forwarding the delete request from Rust (WebKit's surrounding text is stale, so fcitx sends a wrong byte count), deleting in `beforeinput` (the reopened word is not painted), and CodeMirror event observers (the Control release is missed and a word is lost).

The user passed all four steps in the built AppImage on 2026-12-13: plain text, a heading and bold show the word once, and with the IME off Ctrl+Backspace deletes one word. Audit: APPROVE in round 3 ([report](../assets/059-mozc-ctrl-backspace-doubles-text-report.md)). Browser tests pass on Chromium (531); WebKit runs on CI.

Known limit: where the IME's delete does work, the same word typed twice could lose both copies on Ctrl+Backspace.

Timing: wall 1h08m, active 43m, user 18m, wait 3m, blocked 0s | setup 20m, implement 21m, audit 3m (3 rounds), gate 18m | tools 183 (6 subagent) | limits 0, compactions 0, handoffs 3 | ctx peak 150k | cost $6.52 sonnet-5-5 + $0.02 haiku-5-5
