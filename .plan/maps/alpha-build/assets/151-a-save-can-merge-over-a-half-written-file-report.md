# A save can merge over a half written file: decision report

## Finding

Yes, it could. `document_save` merged whatever it read. A file cut to `one\n` from `one\ntwo\nthree\nfour\n` merged cleanly with an edit on the first line and was written. Lazuli writes by rename, so the rest of the other program's write was lost, and so were the base's later lines, with no snapshot. A dirty editor saves as soon as it gets `document_changed`, so a chunked writer that paused past the 200 ms debounce could set this off.

It should not merge.

## Decisions

| Question | Options | Choice | By |
|---|---|---|---|
| Change anything? | record as rare; fix | Fix: it is text loss with no snapshot | main thread |
| How to detect a half write? | wait for the file to settle; Conflict when it may be cut short | Content check. A writer can pause longer than any settle time | main thread |
| What counts as keeping the end? | base's last line survives; the version below | Disk only added to the base, or has the base's last line with text, or only that line was rewritten. The stricter rule broke the CLI tests that merge a last-line edit (ticket 008) | main thread |
| Blank lines when comparing lines? | count them; skip them | Skip: a blank line before the cut would pass for the line before the last | main thread |
| Should the watcher hold partial reads as it holds empty ones? | yes; no | No. It would delay ordinary reloads, and the save is now safe on its own | main thread |

## Not covered

- A partial write that passes the check: a half written append (the base is all there), or a cut that lands in a rewritten last line without being a prefix of the old one.
- An outside edit that changes both of the last two lines with text, or deletes or shortens the end, is now a Conflict while the editor is dirty. Nothing is written.

## Gates

Grilling gate: not applicable (task ticket). Commit gate: wayfinder-master child rule, commit without asking. CI: left to the master.

## Audit

`APPROVE` in round 1. Two seats (auto mode: Copilot had 17 credits, so no `gpt` seat). Claude 8, Gemini 8. No blocking problems. Four minor ones, all declined:

- Claude: the docs name deleting or shortening the end as the cost and not every rewrite of the last two lines. Declined: the sentence before it states the exact rule.
- Claude: a cut that loses only the final newline counts as complete. Declined: nothing but the newline is lost.
- Gemini: a base of only blank lines skips the line comparison. Declined: such a base has no text to lose.
- Gemini: a mid-line cut of a rewritten last line passes. Declined: it cannot be told apart from a finished edit; listed under Not covered.

Checks: `cargo test -p lazuli-core -p lazuli-cli -p lazuli-desktop` 458 passed, 0 failed; `clippy --all-targets -- -D warnings` clean.
