# Ticket 043: built-app outside changes check

Branch `t3/built-app-outside-changes-check`. Council: single mode (Gemini weekly quota used up, Copilot credits 18 <= 20), claude seat only (haiku). Four rounds. Final: APPROVE, score 8.

## Decisions

1. **Where the checks live.** Options: fold into ticket 028's smoke suite, or the ticket 030 manual checklist. Choice: a new smoke spec, `apps/desktop/tests/smoke/outside.spec.ts`, with no edit to `support.ts`, `smoke.ts` or any existing spec (parallel tickets 045 and 047 add specs too). Made by: implementer, from the master's brief. The release checklist is not needed because the spec covers every check.
2. **Overlapping edit trigger.** Options: type then wait for the editor to settle (a polling wait races the 1 s auto-save), or return from the insert and write the outside file as the next statement. Choice: `typeAndReturn` inserts with `execCommand("insertText")` and returns; the outside write follows at once. Base text is an empty file, mine `Mine alone`, theirs `Theirs alone`, so both sides insert at the same place with different lines, which `merge.rs` calls a conflict. Either order of watcher and auto-save ends in a conflict, provided the write lands before the 1 s auto-save. The margin is one WebDriver round trip. Accepted as a known limit; the timeout message names the cause. A retry was refused because it changes the text under test. Made by: implementer.
3. **Snapshot lookup.** Options: scan `.lazuli/snapshots/*`, or find the Item id in `binder.json` by file name. Choice: by id, so each Document's snapshots are checked alone. `binder.json` stores `Kept.md` with the extension (checked with the real core CLI). Reason is read from `snapshots.json` (`outside-conflict`). Made by: implementer.
4. **Both choices.** Keep mine: disk text becomes `Mine alone`, one snapshot holds `Theirs alone`. Use the outside version: disk stays `Theirs alone`, one snapshot holds `Mine alone`. Both checked against `document_resolve` in `document.rs`.
5. **Missing Document.** A clean Document is saved, the file removed, the missing pane (`[data-empty="missing"]`, "Gone.md is missing") must show, nothing recreates the file by itself, Recreate file writes the saved text back and the pane goes. The dirty variant (`snapshot_write(Deleted)`) is left to the mocked Playwright test in `tests/e2e/outside.spec.ts`, because a dirty-then-delete order races the auto-save the same way and a smoke spec must not assert on a lost race.
6. **Titles without doubled letters** (`Reload`, `Kept`, `Outside`, `Gone`, project `Outside Check`), because `renameRow` types with `browser.keys` and WebKitWebDriver drops the second press of a doubled letter.
7. **Proof without a real run.** A throwaway Playwright test (Chromium, mocked core, deleted afterwards) ran the same in-page insert script and every selector: dialog heading, both buttons, missing pane text, Recreate file. `biome check`, `tsc` and `bun test scripts` pass. CI's Linux job is the first real run.

## Audit

| Round | Verdict | Score | Problems |
| --- | --- | --- | --- |
| 1 | DISAPPROVE | 5 | blocking: doubled `e` in `Keep` dropped by `browser.keys` (fixed, renamed `Kept`); minor: binder.json extension (rebutted); minor: auto-save race (accepted) |
| 2 | DISAPPROVE | 7 | three minor items wanting source evidence (rebutted with quoted source) |
| 3 | DISAPPROVE | 7 | blocking: binder.json extension again (rebutted with a real CLI run); minor: create dialog shares role `dialog` (fixed, `before` waits for it to close); minor: race (accepted) |
| 4 | APPROVE | 8 | minor: reload test checks for no dialog once (declined) |

## Declined minor problems

- Reload test checks `dialog().isExisting()` once: a clean editor takes an outside change as a plain reload, and a dialog only follows a save conflict, so a late dialog cannot happen. The seat raised it alone.

## Skipped gates

None of the runner's confirmation gates came up. The Jev audit was skipped as the master instructed. One shell-guard hold (cleanup `rm -rf` of the scratch spec) was put to the user and approved.
