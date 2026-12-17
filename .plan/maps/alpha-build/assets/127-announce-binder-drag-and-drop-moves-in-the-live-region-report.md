# 127 decision report

Council: single-mode (Claude seat only, haiku). Gemini and GPT out of quota. Round 1: APPROVE, 8/10, no blocking problems.

## Decisions
1. **Wording.** Main thread. A drop has no direction, so the "up/down" form cannot apply. Same parent: `B moved. Position 3 of 4 in Manuscript.` Different parent (in, out, section change): `C moved into F. Position 2 of 2 in F.` Same `Position N of M in <parent>.` tail and the same parent naming (`nameOfParent`) as Alt+Arrow. Alternative: reuse "moved out of" for drops; rejected, since the source parent is not what the drop shows.
2. **Counts.** Drop `index` is the final position, so the same-parent total is the sibling count and a cross-parent total is siblings plus one.
3. **When it speaks.** After `api.move` resolves, like Alt+Arrow, so a failed move says nothing. A drop on Trash trashes the Item and does not announce (the Trash flow has its own undo toast).
4. **Shape.** New `dropAnnouncement` in `binderModel.ts`, same live region (`.binder-status`) via the existing `setAnnouncement`.
5. **Tests.** Two Vitest tests in `Binder.test.tsx`: three drops (same parent, into Folder, out to section) and a silence test (failed move, Trash drop). Test tree is static, so totals reflect the pre-move tree plus the Item.

## Declined minor
- `dropAnnouncement` repeats the `Position N of M in P.` string instead of sharing a helper with `moveAnnouncement`: two short lines, the tests pin both wordings.
- `setAnnouncement` after unmount: same as the existing Alt+Arrow path.

## Gates (local; CI skipped by instruction)
tsc, biome ci, vitest on Chromium (784 pass). WebKit, Playwright, smoke suite and Rust gates not run. No visual change, so no light/dark check.
