# Text input (rows 1 to 10)

## Sub-features
Spell-check underlines and the suggestion menu; Mozc composition (preedit, candidate popup, commit, Escape, Ctrl+Backspace); the same in text fields; the no-dictionary case; the X11 input path.

## How to get to it (user POV)
Open a Document in the Binder, click in the text, type. Mozc is on when fcitx5 is the session's input method.

## Driving it with this harness
`rows_text.py` types `teh recieve wrold ` and counts red squiggle pixels under each word (a correct word is the control). WebKitGTK removes the mark from the word touching the caret on every selection change (`Editor::editorUIUpdateTimerFired`) and checks it again once the caret leaves, so row 2 reads `wrold` only after a Space. Row 9 hides `/usr/share/hunspell` with `bwrap` and runs the extracted AppRun. `rows_ime.py` runs in a compositor started with `--inputmethod /usr/bin/fcitx5` (profile written by `vd.sh`), types `nihongo`, Space, Enter, and reads `.cm-line` text, the caret position and the underline pixels. Row 5 compares the `set_cursor_rectangle` the app sends (`WAYLAND_DEBUG=client`) with the composition's place on the page. Row 10 reruns it with `GDK_BACKEND=x11` and XIM and reads the `fcitx` popup window geometry from KWin.

## Gotchas
- fcitx5 must not run for other groups: Mozc would turn `teh` into hiragana. `run.sh` starts one compositor per group.
- The Wayland candidate popup is not drawn in a virtual session, so its placement is judged from what the app hands the input method.
- The harness fcitx5 does not send the delete request the user's session does, and it ends an empty composition during the Ctrl+Backspace chord; rows 7a and 7b cover that sequence (ticket 145).
