# 023 UI outside changes: decision report

Branch `t3/ui-outside-changes-conflict-missing` (continues PR #13, slice 1). Audit: Claude seat only (single-mode), round 1 APPROVE 8, round 2 APPROVE 8.

## Decisions

| # | Question | Options | Choice | Who |
|---|---|---|---|---|
| 1 | What does a `Merged` save do to text typed during the save? | Save again against the new base (the ticket's wording), or rebase the typed text over the merged text | Rebase over the merged text (design notes). Saving again would overwrite the outside edits, because the core keeps one base. A Merged save rebases the text typed during the save over the merged text instead of saving again. | Implementer, slice 1 |
| 2 | What does a dirty editor do when the file goes missing? | Drop its text, or keep it | It keeps its text, sends `snapshot_write(id, text, Deleted)` once, and saves nothing while the file is gone. Recreate file calls `document_recreate`, then the dirty editor saves its text to the recreated file. A clean editor takes the core's text. | Implementer |
| 3 | Who writes the loser snapshot on a conflict? | The UI, or `document_resolve` | `document_resolve` (core). The UI never calls `snapshot_write` for conflicts. | Design notes |
| 4 | Dialog layout | A (words only), B (excerpts) | A, already approved by the user. Keep mine is primary and focused, Escape closes nothing. | User |
| 5 | A second outside change while the dialog is open | Stack another dialog, or update in place | Update the one dialog's disk side in place. Both buttons send the last shown disk hash. A `Conflict` answer to a choice replaces the dialog's disk side. | Implementer |
| 6 | Where does the new logic live? | In `editorController.ts`, or the new `outsideChange.ts` | `OutsideChange` holds conflict, missing, error and the calls. The controller got a host interface and a small edit set. `Modal` focuses `[data-autofocus]` first. | Implementer |
| 7 | Built-app Done test | Drive the built app, or narrow | Narrowed. Tickets 016, 017 and 026 recorded that xdotool cannot drive the built app (Remote Control prompt) and there is no tauri-driver. No built-app run was made here. A task blocked by ticket 028 carries the check. | Implementer |

## Audit

- Round 1 (claude, haiku): APPROVE 8. One minor problem: a `resolve` or `recreate` still running for a Document that was reset cleared the flags of a newer call. Fixed with an epoch counter, plus a Vitest test.
- Round 2 (claude, haiku): APPROVE 8. Two minor problems declined: (1) no separate test for the `recreate` epoch guard, which is the same one-line guard as `resolve`'s, so the resolve test covers the pattern; (2) `reset()` also bumps the epoch for a same-id reopen, but `reset()` is called only from `detach()` (`editorController.ts:321`), which runs on a real Document change.

## Evidence

Vitest 210 pass (11 new in `outsideDialog.test.tsx`), Playwright 21 pass (4 new in `outside.spec.ts`), `tsc` and biome clean, `cargo fmt`, `clippy -D warnings` and nextest 407 pass. `LAZULI_BROWSER=chromium bun run ci` passed; the tauri-driver smoke suite was skipped (no xvfb-run, WebKitWebDriver or tauri-driver).
