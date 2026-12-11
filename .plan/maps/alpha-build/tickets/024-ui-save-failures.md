---
type: task
blocked_by: ["017", "014"]
assets: []
claimed_by: wfm-alpha-build-master-1796956780
claimed_at: 2026-12-11T02:40:22Z
---

## Question

Build the Save failed dialog, Save a copy, Close anyway and the flush on close and quit.

## Decisions used

- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Save failures, closing and quitting, Saving (a failed save does not move the base; the dialog shows again only after a success followed by a new failure).
- [Project format](../../alpha-planning/tickets/004-project-format.md): Writes.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- Save failed dialog

## Tests

- Vitest browser with an IPC mock that fails saves: the state becomes `Not saved`, the dialog shows once, auto-save keeps retrying on its schedule and the dialog stays shut until a success then a new failure.
- Retry saves now; Save a copy… calls `save_copy` with the path from a file dialog.
- Close and quit: on `flush_request` the UI saves and answers `flush_done(token, ok)`; on a failure the close stops and the dialog adds Close anyway, which sends `snapshot_write(id, text, CloseAnyway)` and closes only when it succeeds; if that fails too the dialog drops Close anyway.
- Playwright (mocked IPC): a read-only Project never loses typed text on close.
- Real-disk test on the built app: a read-only folder produces the dialog and the `rescue/` snapshot.

## Done when

- [ ] The dialog and the flush wiring exist, built from the approved design.
- [ ] **Done test:** in the built app, making the Project folder read-only mid-session shows the dialog, Save a copy writes the text elsewhere, and Close anyway leaves a snapshot in the app-data `rescue/` folder.
