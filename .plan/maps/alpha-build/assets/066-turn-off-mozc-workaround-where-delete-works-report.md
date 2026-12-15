# 066 decision report: turn off the Mozc workaround where the delete works

## Decisions

1. **Which webviews carry out the IME's delete?** Options: (a) a table of platforms and versions; (b) detect it at runtime. Choice: (b), main thread. Evidence: WebKitGTK 2.54.2 and upstream WebKit `main` (`WebKitInputMethodContextImplGtk.cpp`, checked 2026-12-15) connect `preedit-*`, `commit` and `retrieve-surrounding` only, so Linux never carries it out. WebView2 and WKWebView could not be tested here and no source says either way, so a table would be a guess.
2. **How is a carried-out delete seen?** Options: (a) a `beforeinput` whose `inputType` starts with `delete`; (b) the text getting shorter between the chord's keydown and the composition start; (c) both. Choice: (c), main thread, because browsers differ in whether the IME's delete raises `beforeinput`. Either signal turns the undo off for that chord. Today's WebKitGTK sends neither (event log in ticket 059), so it still removes the old copy.
3. **What does the editor measure for (b)?** Options: `view.state.doc.length`, or the live `contentDOM` text length. Choice: the DOM text, after the claude seat showed that the document lags until CodeMirror flushes its observer. A test shortens the DOM without a flush and fails on the old measure.
4. **Real-app check on WebKitGTK.** Not run: it needs a release build of the Tauri app. The unchanged path is covered by the existing tests, which replay the logged WebKitGTK sequence. Row 7a of `docs/release-checklist.md` already runs the key in the built app, and gained a line for a webview that does carry the delete out.

## Audit

APPROVE in round 2 (two-seat council: gemini skipped none, gpt skipped because Copilot credits were at 18). Claude 8, Gemini 9, gpt skipped.
- Round 1: claude 7 DISAPPROVE, gemini 6 DISAPPROVE. Both found that the editor measured `doc.length`, which lags the DOM (fixed, DOM text measured, new test). Gemini also asked for an independent `beforeinput` test (fixed) and `<` in place of `!==` (fixed).
- Round 2: claude 8 APPROVE, gemini 9 APPROVE.

## Declined minor problems

- Gemini, round 1: the length is sampled at the `Unidentified` keydown, so a delete before that keydown is missed. No webview is known to delete first; the Wayland log shows the delete after the key; sampling earlier risks decoration changes.
- Claude, round 2: no field test for the `beforeinput` path (same code as the editor, which has one).
- Claude, round 2: a non-delete length change between the keydown and the composition would stop the fix. The logged WebKitGTK sequence has none.
- Claude, round 2: `inputType` read on a plain Event. Browsers always send an InputEvent.
- Claude seat, round 1: "nothing ran on WebKitGTK". Declined as a code change; it is decision 4 and is reported as a limit.
