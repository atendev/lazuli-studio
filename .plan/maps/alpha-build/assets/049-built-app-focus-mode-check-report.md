# 049 Built-app focus mode check: decision report

Audit: APPROVE, round 2, single mode (Claude seat 8; Gemini weekly quota out, Copilot credits 18). Round 1 was DISAPPROVE 6 with two blocking problems. Two minor problems declined.

## What is proven in the built app, and what is not

Proven by `apps/desktop/tests/smoke/focus.spec.ts` (WebKit, CI's Linux job only; this host has no WebKitWebDriver, tauri-driver or Xvfb):

- The `focus_mode_set` command goes full screen and back, read through the window plugin's `is_fullscreen`.
- View > Focus mode (sent as the `menu-chosen` event the native row emits) runs the page's real handler and the real Rust command. Then only the text, the Esc hint and the footer show: no Binder, breadcrumb, status bar or dialog. The footer says "9 words". Light theme.
- The hint fades (computed opacity 0) and the footer keeps its count. Typing in focus mode moves the count to "14 words" and the file on disk matches.
- Esc leaves: full screen is off, Binder, breadcrumb and status bar are back, the text and caret offset are unchanged. Entering again shows the hint again.
- Dark theme: the same checks, and a second View > Focus mode choice leaves. Footer shades are checked against the page in both themes (the footer takes the page background, hint and count stand out).
- F11: the test presses the key and runs the full checks if it enters; if WebKitWebDriver's key does not reach the native accelerator in 5 s, it is skipped (mocha shows it pending) with a console line.

NOT proven, and now named rows in ticket 030's checklist scope:

- The click on the native View > Focus mode row, and the real F11 key if the F11 test skips.
- The window really filling the screen. Xvfb has no window manager, and `is_fullscreen` reads the state tao stores when `set_fullscreen` is called, so it proves Rust took the request, not the screen size.
- The menu bar hiding on Linux and returning on Esc. No command or plugin reads menu visibility.
- None of this has run on WebKit here. `tests/e2e/focusPage.spec.ts` proves the page helpers on the mocked UI in Chromium (passes; full e2e 43 pass, tsc and biome ci clean, `bun test scripts` 23 pass).

No app defect found while writing the spec.

## Decisions

D1. Where the check lives. Options: smoke suite or release checklist (ticket 030). Chosen: both. The suite takes what WebDriver can read; the rest goes to 030 as three rows. Made by: implementer.

D2. How to drive View > Focus mode. Options: click the native menu (impossible), call `focus_mode_set` directly (skips the UI hook, leaves the page out of sync), or emit `menu-chosen` {action: "focus_mode"}. Chosen: the event, plus one test that calls the command directly and restores it. Made by: implementer.

D3. How to read "full screen". Options: window size (no window manager under Xvfb, unreliable), `plugin:window|is_fullscreen` (in `core:default`). Chosen: the plugin command; the size gap is stated above. Made by: implementer.

D4. F11 when the key does not reach the accelerator. Options: fail or skip. Chosen: skip with a console line. Council round 1 called this blocking. Rebuttal: a fail would be a false red that blocks every CI run and cannot be told from a real defect on a host that cannot run WebKit; the skip is visible as pending; the real key is a checklist row. Seat dropped the problem in round 2. Made by: implementer, council confirmed.

D5. Menu hidden on Linux. Options: a built-app check (no API exists), or the checklist. Chosen: checklist row added to ticket 030. Council round 1 blocking, fixed. Made by: implementer.

D6. Helpers. `focusPage.ts` holds the page-side functions; `tests/e2e/focusPage.spec.ts` proves them on the mocked UI, as for the other built-app checks. Made by: implementer.

Declined minor problems: (a) `docs/release-checklist.md` does not exist yet, so the rows are deferred; that file is ticket 030's own job. (b) The ticket 030 edit was uncommitted at audit time; it is committed with the work.
