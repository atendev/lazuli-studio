# 067 decision report: Mozc Ctrl+Backspace in text fields

Result: all four text fields (New project name, Binder rename, Find, Replace with) doubled the word with real Mozc, and all four now show it once. The council approved in round 3.

Gates used: the wayfinder-master child rules. No grilling (task ticket). The commit gate asked nobody. No CI run; the master runs it on the merged batch.

## Decisions

| # | Question | Options | Choice | Who |
|---|---|---|---|---|
| 1 | Which fields need the check? | The four editable fields; also Location | The four editable fields. Location is read-only and was not tried. | implementer |
| 2 | Is the bug real in plain inputs, or only inferred? | Fix from the code reading; reproduce first | Reproduced first: release build, virtual KWin, real Mozc. All four showed `日本語日本語`. | implementer |
| 3 | Where does the fix live? | A handler on each field; one set of capture listeners on `document` | One set on `document` (`imeUndoInFields()`, installed once in `App.tsx`), so every input and textarea is covered. The editor keeps its own `imeUndo()`. | implementer |
| 4 | How much logic is shared with the editor fix from 059? | A second copy for fields; one state machine with a delete function per surface | One `ImeUndo` class. The editor and the fields each pass their own way of removing the old copy. | implementer |
| 5 | How is the old copy removed from a field? | Set `value`; `setRangeText` in `compositionupdate` | `setRangeText`, in `compositionupdate` as in the editor. It sends no event, and the insert that follows reports the field's new value. | implementer |
| 6 | Which tests? | Vitest browser only; Vitest browser and mocked Playwright | Both, as the map's Notes require: `imeUndoFields.test.tsx` and `imeFields.spec.ts`. The Playwright spec was added after the Claude seat's round 1 finding. | implementer, council |
| 7 | Do the new tests fail without the fix? | Rely on the first red run seen; record one | Recorded with the fix switched off: 4 Vitest failures (the Control-not-held test passes, as it should) and 2 Playwright failures. In `assets/067-mozc-event-log.md`. | implementer, council |
| 8 | What changes in the 059 harness? | A copy for this ticket; extend the 059 one | Extended: `SOCKET`, `START=1`, `dclick:`, the `f2` key, and `$ARG` quoted after the Gemini seat's round 1 finding. | implementer, council |
| 9 | Should the release checklist cover the fields? | No row; a row next to 7a | Row 7b added to `docs/release-checklist.md`. | implementer |
| 10 | `bun install` rewrote `bun.lock` (desktop version 0.0.0 to 0.1.0). Keep it? | Commit it here; revert and surface | Reverted as outside this ticket, and surfaced. | implementer |

## Audit

Verdict: **APPROVE**, round 3 of 5.

| Round | Seat | Verdict | Score | Findings |
|---|---|---|---|---|
| 1 | Claude | DISAPPROVE | 6 | Blocking: no mocked Playwright test. Minor: red run not recorded; socket guard loosened and `dclick` unused in the log. |
| 1 | Gemini | APPROVE | 8 | Minor: no Playwright test; `$ARG` unquoted. |
| 2 | Claude | APPROVE | 8 | Minor: socket guard. |
| 3 | Gemini | APPROVE | 9 | None. |

GPT was skipped: auto two-seat, Copilot credits at 18 (limit 20).

Declined, 1 minor (Claude): `fakekey.py` accepts any `wl-0*` socket, not one exact name. The real session is `wayland-N`, so the guard still refuses it, and each ticket needs its own socket name.

## Evidence

- Real Mozc, before and after: `assets/067-mozc-event-log.md`.
- `tsc` and Biome pass. Vitest 538/538. Playwright 46/46 before `imeFields.spec.ts` was added, and its 2 tests passed after. All on Chromium; WebKit runs on CI.
- These results come from the thread that wrote the code. The closing thread changed no code and did not rerun them.

## Limits

- Same as 059: where the IME's own delete does work, the same word typed twice could lose both copies on Ctrl+Backspace.
- Checked in a release build on a virtual display, not in an AppImage or by the user. Checklist row 7b covers that.
