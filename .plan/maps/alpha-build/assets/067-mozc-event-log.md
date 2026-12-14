# 067: event log, Mozc Ctrl+Backspace in text fields

Run on 2026-12-13: release build (`tauri build --no-bundle`), virtual KWin on socket `wl-067`, fcitx5 with Mozc, `WAYLAND_DEBUG=client`, the 059 harness. Keys per field: `nihongo`, Space, Enter, Ctrl+Backspace, then Enter.

## Before the fix

Release build of the parent commit. New project name, Binder rename, Find and Replace with all showed `日本語日本語`. Location is read-only and was not tried. These are the only fields the UI has.

## After the fix

| Field | Screen after Ctrl+Backspace | After Enter |
|---|---|---|
| New project name | `日本語` once | A second Enter created the folder `日本語` |
| Binder rename | `日本語` once | A second Enter saved `Manuscript/日本語.md` |
| Find | `日本語` once | `日本語` once |
| Replace with | `日本語` once | `日本語` once |

In Replace with, a second `nihongo`, Space, Enter after Control was released gave `日本語日本語` (two real words), and Ctrl+Backspace on the second left those two, not three. In that second undo the app received `delete_surrounding_text(9, 0)`, so WebKitGTK still drops the delete and the page removes the copy.

IME off (Ctrl+Space), Find field: `one two` then Ctrl+Backspace left `one `.

## Tests with the fix switched off

2026-12-13, `useEffect(imeUndoInFields, [])` replaced by a no-op in `App.tsx`, then restored. Chromium.

- `vitest run imeUndoFields`: 4 failed (New project name, Binder rename, Find, Replace with), 1 passed (the Control-not-held test, which expects two copies).
- `playwright test imeFields`: 2 failed, `Received: "日本語日本語"`.

With the fix back on, all pass.

## Harness notes

Binder rename is opened with the harness's `dclick:325,211` step.

A step line is split on spaces, so type two words as `type:one space type:two`.
