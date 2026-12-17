# Ticket 120 decision report

Audit: single-mode (Claude seat only; Gemini and GPT seats out of quota). Round 1 APPROVE, 8/10. Minor problems declined: 2 (no failure tests for the context menu and menu bar paths; no rejected-flush test for the menu bar).

- Q: One Undo path or one per trash path? Choice (implementer): one. Binder's `trashedByDrop` became `trashed` and a new `trash()` helper in `Binder.tsx` (trash, then `api.trashed`) serves drop, Delete and context menu. The menu bar handler in `ProjectWindow.tsx` calls `api.trash` then `api.trashed`. Undo stays the 116 `itemPutBack` call.
- Q: Any path left out? No. The scope doc lists Move to Trash in the Edit menu and has no toast rule that forbids this.
- Q: Failure case? A rejected trash skips the toast, since `trashed` runs after the awaited trash. Tested for Delete and the drop.
- Tests: Delete, context menu and menu bar each show the toast and Undo calls `item_put_back`; failed Delete shows none.
- Gates: tsc, biome ci, vitest in apps/desktop (57 files, 772 tests pass before the cleanup; ProjectWindow rerun 22 pass). WebKit, Playwright and smoke suite do not run on this host. No CI run (billing).
