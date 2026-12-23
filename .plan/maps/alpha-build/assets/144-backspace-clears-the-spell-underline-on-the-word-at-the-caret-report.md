# Decision report: Backspace clears the spell underline on the word at the caret

## Read first
The ticket's second `Done when` item ("the three underlines stay after Backspace") is **not met**. The expected behaviour was changed instead. Please accept or reject that.

## Decisions
1. **Is it the editor or WebKit?** Options: editor, WebKit. Chosen: WebKitGTK. Made by the implementer, on a plain `contenteditable` probe and the WebKit 2.50.0 source.
2. **Fix or accept?** Options: a hack (toggle `contenteditable` around a caret move), own spell underlines, accept and correct row 2. Chosen: accept. Made by the implementer. The hack moved the loss to another word and would disturb focus and the input method; own underlines is a new feature.
3. **New row 2.** Backspace, then Space. `teh` and `recieve` must stay after Backspace; all three after Space. Made by the implementer.

## Probe results (red pixels under teh / recieve / wrold, draft AppImage, virtual KWin)
- Editor: typed 5/9/7, after Backspace 5/9/0, after Space 5/9/7.
- Plain `contenteditable`: typed 15/30/26, after Backspace 15/30/0.
- Workarounds on the plain box: `spellcheck` off and on, and caret away and back, stayed at 0. `contenteditable=false` during the move gave wrold 25, teh 0.

## Audit
APPROVE at round 2. Two seats (`gpt` skipped: 17 Copilot credits left). Claude 9, Gemini 8. Round 1 was 8 and 8. Round 1 led to these fixes: the text names WebKitGTK (Cocoa keeps the mark, GTK removes it), the row 3 wording, and the acceptance note on the unmet item.

## Declined minor problems
- Row 2 does not assert that `wrold` is unmarked after Backspace. Kept on purpose, so a WebKit that keeps the mark does not fail a release.
- The source for "no setting" was not in the ticket. It is `Source/WebKit/WebProcess/WebCoreSupport/WebEditorClient.cpp:504` (tag `webkitgtk-2.50.0`): `shouldEraseMarkersAfterChangeSelection` returns false for spelling only on Cocoa and reads no setting. Recorded here rather than in the ticket.
