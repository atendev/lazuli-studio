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

Branch `t3/mozc-ctrl-backspace-reopen-word` (from `wayfinder/alpha-build-master`; SHA is the wip commit that adds this section). No audit round run yet; next is round 1.

Done: user chose B (recorded above). Root cause found (event log, "Root cause"). Fix `apps/desktop/src/imeUndo.ts` + test, wired in `editorController.ts`. 7 tests pass on Chromium, tsc and biome clean.

Left, in order:
1. Verify in the real app with `assets/059-ime-harness/` (socket `wl-059-reopen`): `bun run build` in apps/desktop, `cargo build --release -p lazuli-desktop`, then `APP=.../target/release/lazuli-desktop`, steps `click:325,183 sleep:1 click:900,500 ctrl+end enter` / `type:nihongo space enter sleep:1.5 ctrl+backspace sleep:1.5`. Untested risk: deleting inside `beforeinput` may break the open composition. After the undo, also press Enter and type more, and check the saved file. Cover plain, bold, heading, first word of an empty Document, and IME off.
2. Add a checklist row after row 7 in `docs/release-checklist.md` (renumbering as needed).
3. WebKit test run: Playwright browsers are not installed; set `PLAYWRIGHT_BROWSERS_PATH` to a scratch dir (`LAZULI_BROWSER=chromium` works).
4. Council audit, report, push, AppImage build, then QUESTIONS to the user for the AppImage check.

Read first: the event log asset, `imeUndo.ts`, `imeUndo.test.ts`.
