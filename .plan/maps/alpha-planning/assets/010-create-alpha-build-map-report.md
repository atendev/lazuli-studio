# 010 Create the alpha-build map: decision report

Auto mode, run as a child of wayfinder-master. No user interview. The main thread made each decision, and the council audited. Work branch `t3/finish-create-alpha-build-map-2` (continues `t3/create-alpha-build-map` at `d6fb699`).

## What was built

- `.plan/maps/alpha-build/map.md`: destination (a runnable v0.1.0 with unsigned Linux packages in a private draft release), Notes, Decisions so far, Not yet specified, Out of scope.
- 31 build tickets `001` to `031`: foundations (001-003), core modules (004-011), desktop shell (012-014), UI (015-027), end to end and release (028-031). Each has Question, Decisions used, Tests and Done when with a Done test. UI tickets that own screens have a Screens section.
- `docs/needed-screens.md`: a "Build ticket" column on the "To design" table, plus a note under the intro.
- The alpha-planning `map.md` was not edited. Tickets 001-009, 011 and 014 were not reopened. Tickets 012 and 013 stay open as inputs (see below).

## Decisions

Each row: question, options, choice, who decided. All were made by the main thread unless noted. None needed the user, so no mock artifact was built.

| # | Question | Options | Choice | Reason |
|---|---|---|---|---|
| 1 | Is there a separate CLI ticket? | One CLI ticket at the end, or each core ticket adds its `lazuli` commands | Each core ticket adds its commands and tests them with assert_cmd | The CLI is the core's test harness (`docs/core-architecture.md`), and the kill-mid-save test needs it early. |
| 2 | Image paste and `attachment_add` in v0.1.0? | In, or out | Out | `docs/v010-scope.md` does not list them. Project images already in the Project still render. |
| 3 | What does the blank template put in label and status lists? | Defaults, or empty | Empty lists | The project format allows it, and v0.1.0 has no inspector to use them. |
| 4 | Does the core create a Folder's own text file? | Yes, or never in v0.1.0 | Never. Selecting a Folder shows an empty state. | The scope says Folders have no editable text in v0.1.0. |
| 5 | Formatting commands: toolbar, Format menu or shortcuts? | Any of them | Shortcuts only | The scope has no toolbar and no Format menu. |
| 6 | How is About built? | Native dialog, or a small window loading a React route | A small window on a React route | The design system can then style it. Empty Trash stays a native confirmation with designed wording. |
| 7 | Who resolves wikilinks in the UI? | Ask the core per link, or the UI from the Binder tree it holds | The UI, with the same rules as the core and a shared `fixtures/links/` parity test | A per-link round trip while typing is too slow. Parity test keeps the two from drifting. |
| 8 | How do project images load? | Base64 through IPC, or the Tauri asset protocol | The asset protocol scoped to the open Project | Large images stay out of IPC. |
| 9 | Inputs 012 and 013, which are still open | Make them blockers, or inputs | 012 is an input read again by 009 and 019. 013 blocks only ticket 027. | The check can only change dialect details. Webview text input only matters when 027 starts. |
| 10 | Word counter in the core? | In v0.1.0, or later | Later. The UI counts in v0.1.0 (ticket 021). | The core architecture decision gives counting to the UI until the outline arrives. |

## Audit

Two seats (Claude haiku and GPT 6.1 sol). Gemini was out of quota (weekly window used up), so auto mode left it out.

### Round 1

- Claude 6 DISAPPROVE, GPT 6 DISAPPROVE.
- Fixed (blocking): the Empty Trash wording was "designed in 016" while 013 builds the confirmation and runs earlier (013 now uses a placeholder string, 016 replaces it); 016 lacked the link rewrites from 009 and used a save-before-rename rule that needs an editor that does not exist yet (016 now depends on 009 and calls a `beforeBinderAction()` hook; 017 registers the editor's flush and owns the refusal test and a Done item); 028 claimed every flow but omitted find and replace, focus mode, menu and shell (blocked_by now adds 013, 015, 022 and 025). Raised by both seats, counted once.
- Fixed (minor): 009 pointed to a test in 016 that did not exist (now 017); 023 and 017 both claimed the Editor empty states row (017 designs it, 023 builds the missing state); the CLI `snapshot` and hidden `merge` commands had no test (added to 008); 002 gained a note on why it creates the repo, not 001.

### Round 2

- Claude 7 DISAPPROVE, GPT 10 APPROVE.
- Fixed (blocking): ticket 003's Done test pointed at ticket 002's CI job while 003 is not blocked by it (my round-1 fix introduced it). The Windows and macOS run is now only ticket 002's Done test.
- Declined (minor): 028 omits 018-021 and 027 from blocked_by. Its listed specs use the plain editor, and no spec depends on live preview marks, word count or webview input. Ticket 031 depends on every ticket anyway.
- Declined (minor): the seat could not read `map.md` and `needed-screens.md` because they were outside the round-2 diff. Both were in the round-1 diff and no seat raised a problem on them.

### Round 3

- Both seats re-checked the one changed hunk (ticket 003). Claude 8 APPROVE, GPT 10 APPROVE.
- Declined (minor, Claude): it did not open ticket 002 to confirm that the Done test it now points to covers the Windows and macOS runs. Ticket 002's Done when says the first push to `main` shows green Windows and macOS jobs running `cargo nextest run -p lazuli-core -p lazuli-cli`, which includes `names` and `atomic`.

## Verdict

COUNCIL APPROVE | round 3 | claude 8 | gemini skipped (weekly quota used up) | gpt 10. Three minor problems declined (listed above). Round count 3 of 5.

## Left open

- Ticket 012 (dialect check in Obsidian) is an input to build tickets 009 and 019, not a blocker.
- Ticket 013 (IME and spellcheck check) blocks build ticket 027 only and feeds the manual checklist in 030.
- The alpha cadence, and whether the 3-OS core run stays inside the free minutes, are listed in the alpha-build map's Not yet specified.
