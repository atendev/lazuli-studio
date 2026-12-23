# Ticket 141: Binder arrow keys lose focus to the editor on a Document

## Finding

`ProjectWindow` focused the editor every time a Document finished opening, including when an arrow key made the selection. After one ArrowDown onto a Document, the next arrow went into the text. Tab from the tree does not reach the editor (tested), so the keyboard had no way in other than the accident.

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Do arrows stay in the tree? | yes / no | Yes (ticket decides). Selection by a Binder key (arrows, Home, End, typeahead) skips the editor focus via `onSelect(id, "key")`. | main thread |
| How does a keyboard user enter the editor? | Enter on a Document row; Tab from the tree; global shortcut | Enter on a Document row outside the Trash. | user |
| Enter on a Trash row | focus editor; stay | Stay, so Delete and Backspace keep reaching the row (ticket 131). | main thread |
| Click on the row a key already opened | ignore; refocus | Refocus the editor via `onSelect(id, "click")` after the save, not while renaming. Raised by Gemini (round 1), narrowed after rounds 2 and 3 so right-click and double-click rename keep their focus. | council, main thread |

Docs: `docs/v010-scope.md` Binder keys table has the Enter row.

## Checks

Chromium (WebKit is not installed here): full Vitest 795/795, Playwright 62/62, `tsc` and Biome clean. The arrow test fails with the fix off. New tests: arrows keep tree focus, Enter and a click focus the editor, Enter on a trashed row stays, right-click and double-click on the open row.

## Audit

Auto council, two seats (GPT skipped: Copilot credits 17). Round 1: Claude 8, Gemini 7 (blocking: clicking the already-open row never refocused). Round 2: Claude 6 (blocking: context-menu refocus, missing rename guard), Gemini 7 (rename guard). Round 3: Claude 8, Gemini 8, both APPROVE.

Declined (minor):
- Right-click on an unopened row still focuses the editor when it opens (both seats, round 3). It was true before this change and is outside the ticket.
- `onWrite` does not check that the Document has finished opening or is NotText (Claude). Enter while a key-open is in flight just focuses the editor, and the text arrives into it.
- The right-click test's negative `waitFor` could pass early (Gemini). `saveNow` is async only through the mocked controller and the menu assertion before it settles the state.
