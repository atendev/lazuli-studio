# Ticket 010: core watcher, decision report

Branch `t3/core-file-watcher-010` (fast-forwarded from `t3/core-file-watcher` at `95f3606`). Audit: single seat (Gemini weekly quota used up, Copilot credits 18 <= 20), claude seat only. Round 1 DISAPPROVE 7, round 2 APPROVE 8.

## Decisions

1. **How `binder.json` is told apart from Lazuli's own write.** Options: store a hash of the last written binder; compare the parsed file with the binder in memory. Chosen: compare with memory (`binder_outside_reload`). An equal binder changes nothing, so Lazuli's own write is a no-op without timing and without new state. Made by: implementer.
2. **Does the focus-regain re-check move the base?** Options: move the base to the disk text; leave it. Chosen: `document_recheck` leaves the base, so a dirty editor's later save still merges over it (architecture doc, "Dirty editor"). Made by: implementer.
3. **Cross-process saves in the CLI.** `lazuli watch` is a second process, so its hash cache is stale after `lazuli save` in another shell. Options: ignore it (the save prints as an edit); reload the on-disk index. Chosen: `WatchOptions::share_index` reloads `index.json` before each piece of work; the CLI sets it, the desktop app does not. Made by: implementer.
4. **Dedupe of `document_changed`.** One outside edit can arrive as several file-system events. Chosen: remember the last (base hash, disk hash) sent and skip a repeat. The key resets when the disk matches the base again. Made by: implementer.
5. **What the watcher ignores.** Temp files, everything under `.lazuli/` except `binder.json` (so sync-conflict copies are kept and ignored), `.git`, and non-Markdown content changes (a structural change in any file still reconciles). Made by: implementer, from the architecture doc.
6. **`project.json` changes from outside are ignored.** The doc line says the watcher does not ignore `binder.json` and `project.json` but defines no reaction to `project.json`. Chosen: do nothing and surface a ticket. Made by: implementer. Council seat raised it as minor; declined here.
7. **CLI output.** `outside_change` carries the reconcile report; the events print as their own lines; the readiness line goes to stderr. Made by: implementer.
8. **Poll fallback.** `force_poll` option plus a fallback when the recursive watcher fails to start; logs one line. Made by: implementer.
9. **Portability review (before the audit).** Tests use only `std::fs`, no unix-only code, wait for settled end states with 30 s timeouts, and the CLI test normalises `\` to `/`. `relative()` canonicalises a path's parent for symlinked temp folders (macOS) and `\\?\` prefixes; untested on Windows. Made by: main thread.

## Audit

- Round 1 (claude 7, DISAPPROVE): two blocking problems on the 100-saves-and-renames test. Fixed or rebutted in round 2: a save at a stale path returns `SaveOutcome::Missing` and writes nothing (`document.rs`, `read_file` NotFound), and the test now also checks that the folder holds only the last name and that `binder_changed` fired.
- Round 2 (claude 8, APPROVE): two minor problems, both declined.
- Declined minor problems (4): the 200 ms debounce is not timed by a test (an exact delay would be timing-dependent and fail the portability rule); `project.json` is ignored (surfaced as a ticket); the 100-saves test proves the end state converges, not each event (an end-state test is what the portability rule asks for); `binder_events() > 0` is weak alone (it backs the end-state wait).

## Gates

`bun install` and `LAZULI_BROWSER=chromium bun run ci` passed locally (before the one test hunk added in round 2); the 17 core watch tests pass after it. No GitHub CI run was started.
