# Decision report: Binder rename (ticket 081)

Auto-mode, no grilling. Council: two seats (claude haiku, gemini-4-neon); gpt skipped (Copilot credits 18 <= 20).

| Decision | Options | Choice | By |
| --- | --- | --- | --- |
| F16 Escape vs blur | ref in Binder; ref inside RenameField | `cancelled` ref inside `RenameField`; blur bails when set | implementer |
| F19 blur with a problem | toast; keep open and refocus | keep open, refocus in a microtask (field keeps its text and hint); blur with no problem commits | implementer |
| F19 maxLength | none; 255; 200 | `RENAME_MAX_LENGTH = 200` in `binderModel.ts` (no core limit found to tie it to) | implementer |
| F18 hint | reserve a row; overlay | absolute popover under the field (`.trow` relative, `.hint` absolute, z-index 2, `--lz-shadow-md`) | implementer |
| F17 ring and baseline | keep global ring; drop | `outline: none` on `.rename:focus-visible` (accent border is the cue); input 24px in the 28px row, `margin: 0 -5px` so text starts where the label does | implementer |
| 078 values | move to :root | none needed | implementer |

Audit: round 1 gemini DISAPPROVE 7, claude DISAPPROVE 6. Fixed: F16 test did not fail without the guard (now tests `RenameField` directly, verified failing with the guard off); e2e click target (now `.brow.sec`). Round 2: claude APPROVE 8, gemini APPROVE 9.

Declined minors: label height not compared (input centred, left edge asserted); hint spans field width (intended, screenshots light and dark checked); maxLength attribute only (browser enforces); `cancelled` never reset (field unmounts on Escape); hard-coded 1+4 offset in a test.

Not run on this host: WebKit, Playwright (new e2e test for blur-with-error is unverified), smoke. F16 on the Tauri webview remains unconfirmed live.
