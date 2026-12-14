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

## Root cause (second run, 2026-12-13)

WebKitGTK 2.54.2, `UIProcess/API/gtk/WebKitInputMethodContextImplGtk.cpp`, connects `preedit-start`, `preedit-changed`, `preedit-end`, `commit` and `retrieve-surrounding` on its `GtkIMContext`, and never `delete-surrounding`. GTK's request is dropped there. WebKit's own `delete-surrounding` handling below it works: emitting that signal by hand on `view.get_input_method_context()` deletes correctly.

Forwarding the request from Rust is not enough. WebKit pushes surrounding text only when GTK asks, so fcitx holds the text from before the commit. Its byte count is then wrong (3 bytes, one kanji, seen in the built app after ASCII text), and with empty surrounding text it sends no delete at all. So the page removes the old copy (`apps/desktop/src/imeUndo.ts`).

To open the app with a Document: click `325,183` (Chapter 1), then `click:900,500 ctrl+end enter`.

## The fix in the built app (release binary, virtual KWin, fcitx5 with Mozc)

The first try deleted the old copy in `beforeinput`. The saved file was right, but the reopened word was not painted until Enter: WebKit had already picked where the composition goes. The delete now happens in `compositionupdate`, which WebKit fires before it reads the selection.

| Case | Screen after Ctrl+Backspace | Saved file |
|---|---|---|
| Empty Document, first word | Once. Backspace then gives `にほんご`, so it is an open composition. | Word once after Enter |
| Second Ctrl+Backspace on the reopened word | `にほん`, not doubled | `にほん` |
| End of a heading | Once | `## Title 日本語` |
| Inside `**bold**` | Once | `a **b日本語** c` |
| IME off, `one two` | One word deleted | `one ` |

Playwright's WebKit does not start on this machine (missing `libicu74` and `libxml2`), so the browser tests ran on Chromium only here.

## WebKit and CodeMirror's event observers

The first fix listened through CodeMirror's `eventObservers`. CI on WebKit failed it (run 49200314039): CodeMirror skips the first keydown within 100 ms of a `compositionend` there. In every browser it also skips key events while a composition has text, so the Control release after a reopen was missed. In the built app, `a` Enter, Ctrl+Backspace, Enter, `a` Enter saved `あ`, losing the first word. With listeners on the content element the rebuilt AppImage saves `ああ`, and the heading, bold and IME-off cases still save `## Title 日本語`, `a **b日本語** c` and `one `.
