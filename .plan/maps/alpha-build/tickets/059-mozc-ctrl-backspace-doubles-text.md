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

Expected: the word turns back into an open composition, shown once, as in Kate (the user chose this on 2026-12-13; it replaces "the whole word disappears"). Lazuli removes the old copy itself. Actual: the kanji appears twice. It also happens inside `**bold**` and in headings.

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

Branch `t3/mozc-ctrl-backspace-reopen-word-2`, pushed; SHA is the head `plan:` commit on top of `599975c`. User chose B; do not ask again.

Done: fix in `apps/desktop/src/imeUndo.ts` (own DOM listeners, delete on `compositionupdate`), checklist row 7a, event log. Checked in the built AppImage with real Mozc: plain, heading, bold, repeated word, IME off all right. Chromium 8/8 (all 530 passed before the rewrite), tsc and biome clean. AppImage: `target/release/bundle/appimage/Lazuli_0.1.0_amd64.AppImage` in worktree `t3-dfe1bf50-9475036a137868e1`.

Council: 2 rounds used. Round 2: claude DISAPPROVE 6, one blocking: test "sees Control released while the reopened word is composing" passes on old code too (keyup arrives outside a composition). Gemini round 1 APPROVE 8; round 2 cancelled unanswered.

Left:
1. Fix that test or delete it and rebut with the in-app run (`a` Enter, Ctrl+Backspace, Enter, `a` Enter: old code saved `あ`, new saves `ああ`). Setting `view.composing` by a synthetic DOM edit did not work in two tries.
2. Council round 3, decision report `assets/059-mozc-ctrl-backspace-doubles-text-report.md`, PR to `wayfinder/alpha-build-master` with `[skip ci]`, then QUESTIONS to the user for the AppImage check, then record resolution and timing.

WebKit unit tests cannot run here. Running Playwright WebKit with downloaded libraries was denied by the permission classifier; do not retry. CI (master) covers it.

Read first: `imeUndo.ts`, `imeUndo.test.ts`, the event log asset. Harness: `assets/059-ime-harness/` (socket `wl-059-try`).
