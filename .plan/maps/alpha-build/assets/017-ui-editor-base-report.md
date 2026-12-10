# 017 UI editor base: decision report

Audit: single-mode Claude seat. Round 1 DISAPPROVE 6, round 2 APPROVE 8. Gemini and GPT skipped (out of quota). Run by an implementer thread with one handoff (the first thread used 0 audit rounds).

## Decisions

| # | Question | Options | Choice | By | Verdict |
|---|---|---|---|---|---|
| 1 | Editor empty-state layout | A, B, C mock options | A (icon, title, hint), blank status bar, mock wording | User, then implementer | Approved before build |
| 2 | Who holds the text | Per-Document EditorState cache, or one shared doc | One CodeMirror view, `EditorState` cached per Document, hash check on return | Ticket decisions | Kept |
| 3 | Saving | Fixed interval, or debounce plus max wait | 1 s debounce, 10 s max wait, one save in flight, a newer request replaces a waiting one | Ticket decisions | Kept |
| 4 | Save on blur | Skip, or add | Added in audit round 1 (`EditorView.domEventHandlers` blur calls `saveNow`) with a Vitest case | Council seat, implementer fixed | Fixed, approved round 2 |
| 5 | Binder actions | Separate hook, or the editor flush | `flush()` is `beforeBinderAction()` and runs before rename, move, trash and selection changes; a failed save cancels the action | Implementer | Approved |
| 6 | Failed pre-switch flush | Dialog in this ticket, or generic failure | Generic `onFailure` dialog; ticket 024 owns Save failed dialog | Implementer | Approved |
| 7 | Cached dirty text on unmount | Drop it, or keep with `savedText` | Keep (dirty state derived from `savedText`) | Implementer | Minor, declined (dropping loses edits) |
| 8 | Non-NotText open failure | Empty state now, or leave | Leave: dialog shows; ticket 023 owns the missing-Document state | Implementer | Minor, declined |
| 9 | Blur handler swallows `saveNow()` rejection | Surface, or swallow | Swallow: the controller sets `Not saved` and the next flush rejects | Implementer | Minor, declined |
| 10 | Built-app Done test | Drive the built app, or narrow | Narrowed. xdotool cannot drive the built app (Remote Control prompt), there is no tauri-driver, and ticket 014's debug hook bypasses the UI. No built-app run was made in this ticket. | Implementer | Task surfaced, blocked by 028 |

## Done-test proof

- Byte for byte: `crates/lazuli-core/tests/document.rs` `save_writes_when_the_disk_hash_equals_the_base` (BOM and CRLF kept).
- Unchanged mtime: same file, `unedited_save_writes_nothing_and_returns_unchanged`.
- Save timing and exact text: Vitest `editorController.test.tsx` and Playwright `tests/e2e/editor.spec.ts` (save sent 1 s after the edit with the full text).
- Local CI (`LAZULI_BROWSER=chromium bun run ci`): biome, tsc, 388 Rust, Vitest browser, Playwright. WebKit and remote CI were not run.

## Surfaced

- Built-app editor Done test (type, wait 1 s, file byte for byte; unedited open and close keeps mtime) | task | blocked by 028
