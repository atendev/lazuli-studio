# Ticket 132: fix three failing Chromium e2e specs

Council: single-mode (Claude seat only; Gemini and GPT seats out of quota). Round 1: APPROVE, score 9, no problems. Deslop: diff is 3 spec files, nothing to remove.

## Decisions

1. **Were failures 2 and 3 old?** Ran both specs in a clean worktree of `b0cf8d8` (removed afterwards). Both fail there identically, so 094, 126 and 127 did not cause them. Chosen by the implementer.
2. **`saveFailed.spec.ts` Show in folder.** The mock IPC records `{}` as args when a command is called with undefined args, so `toBeUndefined()` could never hold. App is right (`reveal_saved_copy` takes no args); spec changed to `toEqual({})`.
3. **`savefailedPage.spec.ts` button order.** `SaveFailedDialog.tsx` puts the "Save a copy…" link in the body above the `.btns` row (Keep editing, Retry), so DOM order is Save a copy, Keep editing, Retry. The layout is deliberate (6535fab, 1decb7e). Spec expectation corrected.
4. **`flows.spec.ts` Delete on a Trash row.** Not an app bug. Clicking a Trash document opens it and moves focus into the editor, so Delete edits text and never reaches the Binder tree handler (`Binder.tsx:361-364`). Pressing Delete in the editor must not remove a Binder row, so the app is right. The spec now presses Delete on the tree, as `binder.spec.ts:54` does.
5. **Mock lacked `trash_remove`.** The e2e mock returned the fixed answer and emitted no `binder-changed`, so the removed row stayed. Added a handler next to `trash_empty` that drops the row by id and emits `binder-changed`, as the real core does.

## Results (local)

Playwright Chromium 62 pass (was 59 + 3 fail); vitest (Chromium) 784 pass; cargo fmt, clippy, test pass; `bun test scripts` 28 pass; contrast ok; tsc and biome ci pass. WebKit and the smoke suite do not run on this host. No UI changed, so no light/dark check. GitHub CI skipped (billing). Skipped gates: none other.

Declined minor problems: none.
