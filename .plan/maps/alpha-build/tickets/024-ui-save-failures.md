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

## Handoff

Branch `t3/ui-save-failures`, wip commit below. Council round 0 (no audit yet). Auto mode, child of wayfinder-master (tag `wfm-alpha-build-024-1796956780`).

Done (written, NOT yet run): design mock `assets/024-screens-mock.html` (3 states, light+dark), `docs/needed-screens.md` row set `done` (auto-mode design, not user-reviewed), `apps/desktop/src/saveFailure.ts` (`SaveFailure` class: once-per-streak `alerted`, `closeStopped(timedOut)`, retry, saveCopy, closeAnyway), `SaveFailedDialog.tsx` (`SaveFailedLayer`, `useFailureEvents` on `flush-timed-out`), controller wiring (`failure` field, `Snapshot.failure`, 3rd ctor arg `FailureApi`), `ProjectWindow` wiring (`chooseSavePath`, `saveCopy`, `projectClose`), `restoreState.ts` calls `controller.failure.closeStopped(false)` when the flush fails, `native.chooseSavePath` + capability `dialog:allow-save`, CSS (`.btn.danger`, `.btn.ghost`, `.sp`), fakes, tests `saveFailed.test.tsx` and `saveFailedWindow.test.tsx`.

Left, in order:
1. `bun install` (no node_modules in this worktree), then `tsc`, `biome check`, Vitest with `LAZULI_BROWSER=chromium` (WebKit may not run) for the two new test files and the full suite. Fix failures (likely: fake timers with `userEvent`, `expect(editor()).toHaveTextContent` needs `await expect.element`).
2. Playwright (mocked IPC) test in `apps/desktop/tests/e2e/saveFailed.spec.ts` (pattern: `outside.spec.ts`): read-only Project keeps typed text on close (`flush-request` with failing `document_save`, Close anyway calls `snapshot_write` then `project_close`).
3. Rust: `cargo test` still passes; real-disk test for read-only folder + `rescue/` snapshot (check `crates/lazuli-core` snapshot_write fallback; add a test if missing). The built-app Done test is narrowed as in tickets 017/023 (no tauri-driver here): say so.
4. Council audit (council-audit skill, single-mode if quota says so), up to 5 rounds from round 1.
5. Write `assets/024-ui-save-failures-report.md`, run the Timing close, record `## Answer`, remove this section, commit, push `t3/ui-save-failures`, open PR against `wayfinder/alpha-build-master`, return DONE.

Decisions to put in the report: a conflict-stopped flush opens no Save failed dialog (the conflict dialog owns it); Retry success closes the dialog and does not resume the stopped close; Keep editing and Escape dismiss; Save a copy keeps the dialog open and shows the path; Close anyway closes through `project_close`; `flush-timed-out` opens the dialog even if the save is only slow.

Read first: `apps/desktop/src/saveFailure.ts`, `SaveFailedDialog.tsx`, `editorController.ts` (`fail`, `settle`, `runSave`), `restoreState.ts` flush handler.
