# 047 Built-app word count check: decision report

Audit: Claude seat only (single-mode, council quota: Gemini weekly used up, Copilot credits 18). Round 1 APPROVE 8, round 2 APPROVE 8. Three minor problems declined or rebutted in round 2 (below).

## Decisions

1. **Where the check lives.** Options: add a test to `editor.spec.ts`; add to `support.ts`; a new spec file. Chosen: new `apps/desktop/tests/smoke/wordcount.spec.ts` plus a page-side helper file `wordcountPage.ts`. Reason: two sibling children edit the smoke folder in parallel, so no existing file is touched and the merge stays clean. wdio picks the spec up by the `tests/smoke/*.spec.ts` glob. Made by: implementer.
2. **Fold into ticket 038's step?** The ticket note says to fold if convenient. 038 is already merged as `editor.spec.ts` and the master asked for a separate file, so no fold. Made by: master brief.
3. **How text goes in.** Options: `browser.keys`; `typeIntoEditor`. Chosen: `execCommand("insertText")` as one input event (WebKitWebDriver drops doubled letters). `typeIntoEditor` expects the editor to equal the text, so it cannot append. A local `typeAtEnd` presses Ctrl+End, then inserts through `insertAtCursor`, and waits for the editor text to equal the expected full text. Made by: implementer.
4. **Texts with an unambiguous count** (rules in `fixtures/word-count/README.md`): sentence of 9 words ("café" is one), then " and a second sentence follows" (+5 = 14), then " plus **bold** words and a [link](https://example.com/page)" (+6 = 20: bold stars and link target cut out, "link" counted). The count changes on each of the three insertions, so a second insertion is proved to update it. Made by: implementer.
5. **What is asserted.** `0 words` on an empty Document (twice), then 9, 14 and 20. After the third insert the saved file equals the typed text (polled, no fixed sleep), then switching to an empty Document shows 0 and back shows 20. Reads `footer.status > span:first-child`. Made by: implementer.
6. **Waiting.** All waits poll observable state (status bar text, editor text, file bytes, breadcrumb title) with a 20 s timeout. No fixed sleeps. Made by: implementer, from the CI lessons.
7. **Proof before commit.** Built a throwaway Playwright test in Chromium against the mocked UI that imported `wordcountPage.ts` and walked the same flow: it passed. A second throwaway test proved the breadcrumb helper. Both deleted. `tsc` and `biome ci` clean. wdio itself cannot run on this host; CI's Linux job is the real run. Made by: implementer.

## Audit

- Round 1 (APPROVE 8): minor 1, `open("Counting", "")` passes at once while empty Other is open. Fixed: `open()` also waits for the breadcrumb title (`openTitle`, last `.crumb-part`). Minor 2, a comment said the live preview hides nothing while the marked text has marks. Fixed. Minor 3, only runs in CI. Rebutted: the ticket names the smoke suite, which runs only in CI by design.
- Round 2 (APPROVE 8): minor 1, the spec file itself never ran under wdio. Declined: the host has no WebKit, tauri-driver or display, and the page scripts and selectors were proved in Chromium. Minor 2, text goes in by one insert event, not key presses. Declined: same path as `typeIntoEditor`, forced by the doubled-letter lesson. Minor 3, `read` might be async. Rebutted: `support.ts` `read` is `readFileSync`.

## Not covered

The real app's count runs only when CI's Linux job runs the suite. The release checklist (ticket 030) was not edited.
