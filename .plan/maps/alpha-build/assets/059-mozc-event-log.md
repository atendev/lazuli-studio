# 059: event log, Mozc Ctrl+Backspace

Reproduced on 2026-12-13 with the draft v0.1.0 AppImage (84,335,096 bytes, same size as the release asset) on a virtual KWin with fcitx5 5.1.23 and fcitx5-mozc 3.35, native Wayland. Keys: `nihongo`, Space, Enter, Ctrl+Backspace. The saved file held `日本語日本語`.

## Real app, Wayland protocol (`WAYLAND_DEBUG=1`)

```
wl_keyboard.key(29, pressed)                  Ctrl. No Backspace key ever reaches the app.
zwp_text_input_v3.delete_surrounding_text(9, 0)   Mozc undo: remove the 9 bytes (3 kanji) before the caret
zwp_text_input_v3.done(10)
zwp_text_input_v3.preedit_string(nil)
zwp_text_input_v3.commit_string("")
zwp_text_input_v3.done(10)
zwp_text_input_v3.preedit_string("日本語", 0, 9)   the word reopens as a composition
zwp_text_input_v3.done(10)
```

The delete is never carried out. With three words (9 characters) before the caret it also deletes nothing.

## Same keys elsewhere, same session

| App | Result |
|---|---|
| GTK3 TextView | Text goes `日本語` then empty: the delete works and the word is an open composition. |
| Kate | Gets the same delete request and shows `日本語` once, highlighted as an open composition (screenshot). |
| Plain WebKitGTK contenteditable and textarea (host) | Doubled, so CodeMirror and Lazuli's keymap are not the cause. |

## Page events, plain contenteditable

```
keydown Control  null false "日本語"
keydown Unidentified  null false "日本語"
compositionstart   ""  "日本語"
compositionupdate   "日本語"  "日本語"
beforeinput  insertCompositionText "日本語" true "日本語"
input  insertCompositionText "日本語" true "日本語日本語"
keyup Control  null true "日本語日本語"
```

No event asks the page to delete anything. In this harness run fcitx did not send the delete request at all (it did in both runs of the real app), and the text doubled either way. These page events have not been captured inside the Lazuli AppImage itself.

## Not known

Which line in WebKitGTK or GTK drops the request. A keymap change in Lazuli cannot help, because Mozc consumes the key.
