# 063 Cut v0.1.0 again: docs part, decision report

Scope set by the master: only the first Done-when bullet. The recut, CI, replacing the draft and tag, and the user's checklist belong to the master and the user.

## Decisions

1. **Which sections change in `CHANGELOG.md`.** Options: add a new Unreleased block, or edit the 0.1.0 section. Chosen (implementer): edit 0.1.0, because it already holds the whole first release, and move its date to 2026-12-15, the recut date. `## [Unreleased]` stays empty. `scripts/bump-version 0.1.0` reported no change, so no version file moved.
2. **Where the new lines go.** Chosen (implementer): the Projects line takes the New project change (058); two new bullets, Window (061) and Menus (062); the Focus mode line says the bar hides; the Spellcheck and input methods line takes the Mozc fix (059, 066, 067).
3. **Release notes shape.** Options: a "since the first draft" section, or "Highlights". Chosen (implementer): "Highlights", because the first draft was never published and a reader of the public notes has no earlier draft to compare with. Gemini and Claude seats raised no objection.
4. **Known issues added.** One bullet: the chrome was checked on KDE only (Wayland and Xwayland, several scales); GNOME and a real X11 session are untested; fractional scales render at an integer scale and the desktop resamples (ticket 065). Left out: the "same word typed twice loses both copies" limit from 059, because 066 removed it. Left out: focus-mode shortcuts, because 069 showed F11 and Ctrl+\ work. F10 from a fresh window works (071).
5. **Claims checked against.** Tickets 058, 059, 061, 062, 065, 066, 067, 069, 071 (Answer sections), `docs/v010-scope.md` ("Title bar and window controls", "Menus"), `window_chrome.rs:41` (480x320 minimum), `MenuBar.tsx:232` (Alt mnemonics).

## Audit

Council auto mode, two seats (GPT skipped: Copilot credits 18).

- Round 1: claude 5 DISAPPROVE, gemini 6 DISAPPROVE. Fixed: the stale double-copy known issue, the Window bullet claiming all four windows have all controls, the shortcuts claim for the start screen and focus mode, the "X11" wording (now Xwayland), "next whole scale" (now "integer scale"), and the missing "Replace with" field.
- Round 2: claude 8 APPROVE, gemini 10 APPROVE.

Declined minor: claude seat 2 says "Closing a window saves unsaved text first" is not shown in the files it read. Ticket 061 scope and `docs/v010-scope.md` ("Close button") state it, and 061's Answer reports the user's check of unsaved text kept on close.

## Gates run locally

`cargo fmt --check` and `clippy -D warnings` pass. `bun test scripts` passes (28). `bun run ci` stopped at `cargo nextest` because `cargo-nextest` is not installed here; the change touches only Markdown, so later gates cannot differ. CI runs on the master's merged batch.
