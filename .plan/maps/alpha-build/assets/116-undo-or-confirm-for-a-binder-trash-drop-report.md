# Ticket 116 decision report: undo or confirm for a Binder Trash drop

Audit: single-mode (Claude seat only; Gemini and GPT seats out of quota). Round 1 APPROVE, score 8, two minor problems declined.

| Question | Options | Choice | By |
|---|---|---|---|
| Undo toast or confirm? | Confirm dialog before trashing; Undo toast after | Undo toast. Trash is reversible (`item_put_back` restores parent, index and name), a confirm would slow a frequent drag, and 119's action toast exists for this. | implementer |
| Where does the toast fire? | On drop start; after the trash succeeds | After success, inside the guarded action, so a failed trash shows Action failed and no toast. | implementer |
| Scope | Drop only; also Delete key and menu | Drop only, as the ticket asks. Delete and Move to Trash keep their behaviour (a test pins it). | implementer |
| How does the Binder reach the toast? | New toast prop; optional `BinderApi.trashedByDrop` | Optional `trashedByDrop(id, title)` on `BinderApi`; ProjectWindow shows the toast. Existing fakes still satisfy the type. | implementer |
| Undo failure | Silent; Action failed | Action failed "Couldn’t put the Item back", through the same flush guard. | implementer |

Declined minor problems (council seat):
- Toast-closed assertion has no wait: the toast unmounts synchronously (no exit animation), so no flake.
- `showToast` stability: it is a `useCallback` with `[]` deps (Toast.tsx:13), so the `api` memo is stable.

Gates run locally: `bun run tsc` clean; `biome ci` exit 0 (only existing warnings); vitest 56 files, 760 tests pass. Rust untouched, so cargo gates skipped. WebKit, Playwright and the smoke suite do not run on this host; Undo was tested in Chromium only. No light/dark screenshot check: the toast styles are unchanged.

Surfaced: Delete key and Move to Trash menu item have no Undo toast (left out of scope).
