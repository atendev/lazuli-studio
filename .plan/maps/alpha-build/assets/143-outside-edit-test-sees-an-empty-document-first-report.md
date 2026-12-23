# Outside-edit test sees an empty document first: decision report

## Cause

`std::fs::write` empties a file and then writes it. The watcher re-reads the open Document whenever anything is queued, including late events from the test's own setup or a focus re-check. One of those reads landed between the two steps and sent `document_changed` with empty text. The full write then sent the second event.

## What an open editor did during another program's in-place save

- Clean editor: showed an empty page, then the new text. It never saves while clean, so nothing was written.
- Dirty editor, typed text only added: the save merged over the empty file and wrote the typed lines alone. If the other program then wrote over that, the typed text left both the disk and the editor with no snapshot. This was a real text-loss path.
- Dirty editor, changed lines: already a Conflict, nothing written.

## Decisions

| Question | Options | Choice | By |
|---|---|---|---|
| Change the app or the test? | test only; watcher only; both | Both | main thread |
| What does the watcher do with an empty read? | drop it; report it; hold it until it stays empty | Hold for 1 s (`WatchOptions::empty_settle`). A file emptied on purpose is still reported. | main thread |
| Where does the hold live? | sleep in the worker; timer on the worker's queue | Timer (`recv_timeout`), decided on the bytes just read, so nothing can change between check and use | main thread |
| Save over an empty file with unsaved typing | merge as before; Conflict | Conflict, nothing written | main thread |
| Where does the save rule live? | `merge3`; `document_save` | `document_save`. In `merge3` it broke the property that a clean merge is the same from either side. | main thread |
| How does the desktop test stop depending on timing? | keep the in-place write; rename into place | Rename into place. The in-place case is covered by core tests. | main thread |

## Not covered

- A program that writes one file in several chunks can be read half written (not empty). This is reported as before. A save from a dirty editor in that moment can merge against the partial text. Most programs write a text file in one call.
- A program that stays between emptying and writing for more than 1 s is reported as empty. A dirty save then still conflicts.

## Gates

The grilling gate did not apply (task ticket). Commit gate: the wayfinder-master child rule, commit without asking. CI: left to the master.

## Audit

`APPROVE` in round 1 (auto mode, two seats: Copilot had too few credits for `gpt`). Claude 8, Gemini 9. No blocking problems. Gemini listed none. Claude listed three minor ones:

- What the editor shows after the Conflict was not stated. Answered: `openConflict` (`apps/desktop/src/outsideChange.ts:93`) leaves the editor text alone and opens "File changed outside Lazuli". When the full file arrives, `changed` updates the dialog's other side. No code change.
- A focus re-check might bypass the hold. Answered: `window_focused` calls `handle.recheck()` (`apps/desktop/src-tauri/src/shell.rs:812`), which goes through the worker. No code change.
- `a_file_caught_empty_in_the_middle_of_a_save_is_not_reported` still waits on a clock. Declined: the hold is 60 s and the quiet window 1.5 s, so a slow machine cannot flip the result.

Checks: `cargo test -p lazuli-core -p lazuli-cli -p lazuli-desktop` 455 passed, 0 failed; `clippy -D warnings` clean.
