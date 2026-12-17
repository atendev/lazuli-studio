# Ticket 109 decision report

Council: single-mode (Claude seat only); Gemini and GPT seats out of quota.

- Q: How to test in a real WebKit engine with no built Tauri app or WebDriver? Options: build Tauri; Playwright WebKit (not installed); WebKitGTK MiniBrowser with a harness page. Choice: MiniBrowser + harness of the real `RenameField`, in an isolated virtual KWin, real key events via xdotool (implementer). Harness deleted, no source change.
- Q: Does F16 reproduce? Result: no. Escape never commits; blur on a bad name keeps the field focused; blur on a good name commits.
- Q: Code change? None needed.
- Audit: round 1 DISAPPROVE 6/10 (overclaims, step 2/3 wording); fixed. Round 2 APPROVE 8/10 (Claude seat). Declined: none.
- Not confirmed: built app, real ProjectWindow wiring, mocked Playwright test, macOS/Windows webviews. Human steps are in the ticket's Answer.
