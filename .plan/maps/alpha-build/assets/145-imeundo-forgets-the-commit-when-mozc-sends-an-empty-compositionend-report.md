# Decision report: imeUndo and the empty compositionend

Audit: APPROVE in round 2. Claude seat 9, Gemini seat 9, GPT seat skipped (Copilot at 17 credits, under the 20 needed).

| Question | Options | Choice | Who | Notes |
| --- | --- | --- | --- | --- |
| Should `imeUndo` ignore an empty `compositionend`? | keep the last commit; overwrite it | Keep it. The old copy is still removed only with Control down, the same reopened text, and that text before the caret. | main thread | Both seats approved. |
| Should the empty event also leave `lengthAtChord` alone? | leave the reset; keep the value | Leave the reset. The next `Unidentified` keydown measures again. | main thread | Declined Gemini's minor finding. |
| Add a test for a cancelled composition that now keeps the commit? | add; skip | Skip. Keeping the commit is intended. | main thread | Declined Claude's minor finding. |
| Run the WebKit test gate locally? | Docker container; leave to CI | Leave to CI on the merged batch. The unit test ran on Chromium, and the built AppImage (WebKitGTK) passed rows 7a and 7b. | main thread | Declined Claude's minor finding. |
| What about the "by hand" half of Done-when? | ask for a manual pass; record why it is not needed | Record it in the ticket. A session that sends no empty `compositionend` behaves as in the build passed by hand on 2026-12-13. A manual pass of 7a and 7b is optional. | main thread, after both seats raised it | Both accepted in round 2. |

## Checks

- New test failed before the fix and passes after.
- Vitest browser suite on Chromium: 796 tests in 58 files pass. `tsc` and `biome ci` are clean.
- `verify-lazuli` `ime` group on an AppImage built from the branch: rows 4, 5, 6, 7, 8, 7a, 7b and 10 pass (second run). The first run stopped after 7a with an EOFError on the inspector socket; the cause is not proven.
- Deslop: nothing to remove.
