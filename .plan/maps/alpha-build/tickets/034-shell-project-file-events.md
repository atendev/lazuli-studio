---
type: task
blocked_by: ["014", "015"]
assets: []
claimed_by: wfm-alpha-build-master-1796896611
claimed_at: 2026-12-10T10:50:00Z
---

## Question

Send the core's `project.json` change events to the Project window and react to them in the UI.

## Decisions used

- [Core project.json outside changes](./033-core-project-json-outside-changes.md): the watcher sends `project_changed { labels, statuses }` once per outside change, and `project_file_invalid { error }` (`FormatTooNew` or `Damaged`) once per distinct bad file.
- [IPC for documents and events](./014-ipc-document-and-events.md): the shell runs `watch` for each open Project.

## Tests

- Rust integration test: an outside edit to `project.json` reaches a recording sink as one `project_changed`; a newer `format` reaches it as one `project_file_invalid`.
- Vitest browser: the UI store updates its label and status lists on `project_changed` and shows the changed-file notice for `project_file_invalid`.
- `bindings.ts` regeneration check stays empty.

## Done when

- [ ] A specta event DTO for each event, an arm in `TauriHost::emit`, and the UI store's reaction exist.
- [ ] **Done test:** the Rust and Vitest tests above pass.

## Notes

Surfaced by ticket 033. Ticket 023 (outside changes in the UI) waits on this.

## Answer

The shell forwards both `project.json` events to the Project's window. `ProjectChanged { labels, statuses }` and `ProjectFileInvalid { error }` are specta events built from the existing `LabelDto`, `StatusDto` and `CoreErrorDto`, each with an arm in `TauriHost::emit`. In the UI, `useProjectFileEvents` (in `projectFile.ts`) replaces the view's label and status lists on `project_changed`, and `ProjectFileNotice` (the existing `Modal`) tells the writer when the file is newer or damaged; Lazuli keeps the lists it had open. Rust tests drive the real watcher through the shell onto a recording outbox (one `project_changed`, one `project_file_invalid` for `format: 999`). Four Vitest browser tests cover the lists and both notices. `bindings.ts` is regenerated and the gate is clean. Audit: single Claude seat (Gemini and GPT out of quota), round 2 APPROVE 9. Report: [034 report](../assets/034-shell-project-file-events-report.md).

Timing: wall 8m, active 8m, user 0s, wait 0s, blocked 0s | implement 7m, audit 1m (2 rounds) | tools 54 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 128k | cost $1.62 sonnet-5-5 + $0.01 haiku-5-5
