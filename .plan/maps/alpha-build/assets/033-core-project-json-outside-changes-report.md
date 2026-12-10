# Ticket 033: core `project.json` outside changes, decision report

Branch `t3/core-project-json-outside-changes`. Audit: single seat (Gemini and GPT seats out of quota), Claude seat only. Round 1 APPROVE 8, two minor problems (one fixed, one declined).

## Decisions

1. **What counts as a change.** Options: compare bytes or a stored hash of Lazuli's last write; compare parsed data with the data in memory. Chosen: parsed data (`Project::project_outside_reload`, same idea as `binder_outside_reload`). A reformat, a touch, and Lazuli's own write (which updates memory before it writes) are no-ops without any timing. Made by: implementer.
2. **Unknown keys.** The whole parsed object replaces `Project.file`, so unknown keys (targets, keywords, metadata) survive and later writes keep them. A unit test checks `targets` survives. Made by: implementer, from `docs/project-format.md` rule 4.
3. **Which files are unusable.** A `format` above the loaded one is `FormatTooNew`. A lower one, a missing or zero `format`, a non-object, a bad `labels` or `statuses` list, or unparsable JSON is `Damaged`. Lower is Damaged because an open Project cannot upgrade mid-session. The open Project (memory) is untouched in all of them. Made by: implementer.
4. **Reporting a bad file once.** `Project.rejected_project_file` holds the SHA-256 of the last refused bytes. The same bytes again report nothing; any good read clears it, so breaking the file the same way later is a new report. Options: report every event; dedupe by hash. Chosen: hash. Made by: implementer.
5. **A missing `project.json`.** Leaves memory alone and reports nothing, like `binder.json`. A transient delete inside an atomic replace is joined by the debouncer, and a real delete is better handled by the next open. Declined to raise an error for it. Made by: implementer.
6. **Event shape.** Two new variants of `lazuli_core::Event`:
   - `project_changed { labels: [{ name, color? }], statuses: [{ name }] }`, sent once after a reload with the whole lists.
   - `project_file_invalid { error: CoreError }` (`{"kind":"FormatTooNew"}` or `{"kind":"Damaged"}`), sent once per distinct bad file.
   Project events go out before `binder_changed` in the same piece of work. The CLI prints both through the existing `PrintSink`, so `lazuli watch` names the change with no CLI code change. Made by: implementer.
7. **Shell not touched.** Ticket 014 runs in parallel in the shell layer. `apps/desktop/src-tauri/src/host.rs` ends its event match with `_ => Ok(())`, so the new variants compile and are dropped there. Wiring is surfaced as a follow-up (below). Made by: implementer, per the brief.
8. **Docs.** `docs/core-architecture.md` got one bullet on `project.json` under "Several windows, processes and machines" and two rows in the events table. The doc already said the watcher does not ignore `project.json`; ticket 010 left the reaction open. Made by: implementer.
9. **Portability.** Tests use only `std::fs` writes and renames, no `mv`/`sed`/`cp`, no unix-only code, wait for settled end states with 30 s timeouts, and count only `project_changed` where a truncating write could be read half done. No new path code: `classify` reuses 010's `relative()`, so the `\\?\` check in the ticket's Note still waits for the first `main` run on Windows and macOS. Made by: implementer.

## Audit

- Round 1 (claude 8, APPROVE): two minor problems.
  - Fixed: no watcher test covered the open-time format upgrade write, the one real own-write. Added `the_format_upgrade_at_open_is_not_reported_as_an_outside_change`, and renamed the misleading binder-write test.
  - Declined: `the_same_bad_file_is_reported_once...` counts events after an in-place same-bytes write; a half-read would need the truncate and the write to straddle the 200 ms debounce, and the test waits for a settled end state. Low flake risk, not a defect.

## Gates

`cargo fmt --check`, `cargo clippy --workspace --all-targets -- -D warnings` and `cargo nextest run --workspace --no-fail-fast` (369 tests, then the watch binary again after the last test) pass locally. Nothing outside Rust changed, so `bun run ci` was not run. No GitHub CI run was started.

## Event contract for the shell

Core `Event::ProjectChanged { labels: Vec<Label>, statuses: Vec<Status> }` and `Event::ProjectFileInvalid { error: CoreError }`. The shell needs a specta event DTO for each (`CoreErrorDto` already mirrors `CoreError`), an arm in `TauriHost::emit` to the Project's window, and the UI store's reaction (replace the lists; show an error for the invalid case). Nothing sends them to a window until the shell runs `watch` for each open Project.
