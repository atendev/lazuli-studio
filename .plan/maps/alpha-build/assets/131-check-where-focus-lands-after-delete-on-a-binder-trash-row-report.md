# Ticket 131: where focus lands after Delete on a Binder Trash row

## Finding

Delete and Backspace were lost. A click on a trashed Document selected it, the Document opened, and `ProjectWindow` then focused the editor. The keys went into the trashed text and no dialog opened. Reproduced in a real browser before the fix (Vitest browser, and the mocked Playwright page on localhost).

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| How do the keys reach the row? | Skip the editor focus for a Document in the Trash; skip it for every Binder click; forward Delete from the editor | Skip it for the Trash only. `docs/v010-scope.md` says keys on a focused Binder row never reach the editor, and other rows keep their current click-to-write behaviour. A click into the editor still focuses it. | main thread |
| Where is focus after the removal is confirmed? | Change it; leave it | Leave it. A throwaway probe showed it on the Binder tree. | main thread |
| Arrow keys on a Manuscript or Research Document also move focus to the editor | Fix here; new ticket | New ticket. It is outside this question and changes how clicks and keys open Documents. | main thread |

## Checks

- Chromium: Vitest 792/792, Playwright 62/62, `tsc` and Biome clean.
- WebKit (Playwright container): `ProjectWindow.test.tsx` 23/23, `flows` and `binder` e2e 15/15, full Vitest 790/792. The two failures are in `longChapterClick.test.ts` and happen there without this change too. CI on the batch will show whether they are only the container.
- The updated e2e spec fails on the tree focus check without the fix.
- An earlier Playwright run reused a dev server that was already on port 1420 (10 failures). It was not this branch's run; the rerun with its own server passed 62/62.

## Audit

Auto council, two seats (GPT skipped: Copilot credits 17, at or below 20).

Round 1: Claude 9, Gemini 8, both APPROVE. Fixed: the e2e waits for the loaded text (Gemini), checks tree focus after Cancel and after removal (Gemini), and no longer re-clicks the selected row (Claude). Round 2: Claude 9, Gemini 9, both APPROVE.

Declined:
- The Cancel handler still calls `controller.focus()` (Gemini, round 1). The dialog returns focus to the tree when it closes, and the e2e now shows Delete working right after Cancel, so the handler stays.
- The e2e counts `trash_remove` without checking its id (Claude, round 2). The next lines show that the right row left the tree.
