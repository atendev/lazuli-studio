# Ticket 088 decision report

Audit: single-mode (Claude seat only; Gemini and GPT out of quota). Round 1: APPROVE, score 8, one seat.

| Decision | Choice | Made by |
| --- | --- | --- |
| Dialog wrap and height (F50, F51) | `.dialog` is a flex column, `max-height: calc(100vh - 32px)`, `overflow-wrap: anywhere`; `.body` scrolls, title and `.btns` stay pinned. `.body` has -8px/+8px margin and padding so negative-margin buttons are not clipped. | implementer |
| Open failed (F58) | Body first, then Folder with Copy path, then Reason with Copy reason; secondary "Open another project…" closes the dialog and calls the existing `pickAndOpen`. New shared `FailureDetail` block. | implementer |
| Action failed (F59) | Optional `action` label is the title; reason on its own line. Labels set for Empty Trash, new Document/Folder and move to Trash (ProjectWindow owns them). Binder-originated failures stay generic (Binder files are 083's). Dropped "Nothing was changed." because Empty Trash can fail part-way. | implementer |
| Empty Trash (F60) | One sentence, button "Move N items to system trash". Menu action with an empty Trash opens nothing. No toast: the app has no toast component. | implementer |
| Project file notice (F61) | Title "This project’s settings file changed" (newer-format variant has its own title), names the Project, Copy path. | implementer |
| Missing pane (F57) | Quoted name, wrap rule on `.empty-state`, "Your text is still in this window." | implementer |
| Start screen (F65, F66) | Ellipsis and `title` on recent names, `min-width:0` on `.start`; one 640px breakpoint stacks the screen with a compact header row (F65 asked for 640 and 560; merged). Empty line in secondary colour with the New project pointer. | implementer |

Declined minor problems: silent no-op without toast (named, no toast infrastructure); merged breakpoints (named); `.rpath` already has ellipsis (rebutted, startScreen.css); card plus body scroll is a fallback only for dialogs with no `.body`; empty `.catch` on clipboard copy matches Save failed's Copy details; the null-project fallback in the notice is harmless; `.sp` exists (`dialogs.css:54`).

Checks: tsc, biome (only the 8 existing warnings), vitest 699 pass on Chromium (wordCount and findPanel timing flakes passed on rerun), contrast 78 pairs. Light and dark screenshots at 400px width for Open failed, Empty Trash and the Start screen, taken in Chromium via vitest. Playwright e2e and smoke specs were updated for the new copy but not run (WebKit and Playwright do not run on this host).
