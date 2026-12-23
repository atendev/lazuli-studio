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

## Recut from main (2026-12-22): documentation pass

Scope: docs only. The draft was built from `4972933`, 253 commits behind main. The user approved replacing it from current main.

| Decision | Choice | By |
|---|---|---|
| How to find what users see since `4972933` | Decisions lines and merge subjects in the map, not a full diff read | implementer |
| CHANGELOG date | 2026-12-22, version stays 0.1.0 | implementer (per brief) |
| What goes in CHANGELOG | One line per user-visible area: window edge and inputs (074, 079), Binder keyboard, drag, Trash and Undo (080 to 083, 112, 116, 117, 120, 126, 127, 141), Find (090), fonts and scrollbars (084, 092), Save failed (087, 111, 114), focus mode (085), dialogs, menus and Start screen (086, 088, 089, 091, 094) | implementer |
| Test-only and refactor tickets (096 to 106, 128 to 140 bar 137, 138, 140) | Left out; they change nothing a user sees, apart from the Find first-line fix (137, listed) | implementer |
| Known issues added | Task items and tables later (095); drag image under the pointer not dimmed on WebKitGTK (118, 123); Windows drag never run (124, 125); corners and edge seen only in a virtual KWin with no shadow (079, 107) | implementer |
| Checklist | New section after row 28, rows 29 to 34: window edge on the user's KWin (ticket 107), Binder drag, Alt+Arrow, Trash keys and Undo, empty Trash toast, Find; row 13 gains Details and Show in folder; stale 054 and 027 notes removed | implementer, council |
| `docs/releasing.md` | Checked, nothing plainly wrong, unchanged | implementer |

Audit: claude seat round 1 DISAPPROVE 7 (drag wording was wrong), round 2 APPROVE 8; gemini seat round 1 DISAPPROVE 5 (Enter/F2, title bar text, shadow wording, row order), round 2 DISAPPROVE 7 (could not read the CHANGELOG tail), round 3 APPROVE 9. GPT skipped (Copilot credits 17).

Declined minor: checklist section headers do not list every ticket their rows touch; "Project name" in place of "Name" field wording; start window and Start screen capitalisation.
