---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1796914844
claimed_at: 2026-12-10T15:01:10Z
---

## Question

Make the Binder show a Document whose file name ends in `.md` as a Document, so a real Project's Documents open in the editor.

## Decisions used

- [UI Binder](./016-ui-binder.md): `kindOf` in `apps/desktop/src/binderModel.ts` reads a name with no extension as a Document and any other extension as `other`.
- [UI restore state](./026-ui-restore-state.md): the built-app relaunch did not reopen the saved Document, because `kindOf` reads a `.md` name as `other`.
- Project format (`docs/project-format.md`): check what `name` holds for a Document (the title or the file name) before changing `kindOf`; fix the side that is wrong.

## Tests

- A Vitest case for `kindOf` and a Playwright case where the mocked tree holds the names the core really sends (use a name taken from a real `lazuli new` Project or `fixtures/`), open the Document, and the editor shows it.
- If `kindOf` and the core disagree, a Rust test that fixes the contract.

## Done when

- [ ] A Document created in the Binder and a Document in `fixtures/` open in the editor in the mocked Playwright run, and a `.png` and `.pdf` still show as an image and a PDF.
- [ ] The cause (the name the core sends, versus what `kindOf` expects) is written in the Answer.

## Notes

Surfaced by ticket 026. It blocks ticket 028 (the end-to-end suites open real Documents), so take it in the next batch.

## Answer

**Cause.** The core sends a Document's on-disk name with the extension (`Node.name`: "the on-disk name, extension included", `crates/lazuli-core/src/binder.rs:72`; `tests/binder.rs:71` pins `Untitled.md`). `item_rename` takes the title without `.md`. `kindOf` assumed the opposite: a name with no extension was a Document and any extension was `other`, so every real Document read as `other`. The UI and its mocks were wrong; the core and `docs/project-format.md` were right (the table's "Binder title" is the name shown, not the name sent).

**Fix** (`apps/desktop/src/binderModel.ts`, `Binder.tsx`, `ProjectWindow.tsx`):
- `kindOf` follows the core rule: a `.md` name (any case, with a stem) is a Document. A name with no extension is `other`, as in the core.
- New `titleOf` strips `.md` from a Document for the row text, the rename field, the breadcrumb and the empty state.
- `renameProblem` compares the on-disk name (title plus `.md`) with sibling names, as the core's `check_free` does.

**Tests.** Vitest: `kindOf`, `titleOf`, `renameProblem` cases; the `doc` helpers in the Binder, ProjectWindow and restoreState tests send `.md` names. Playwright: the Binder mock now stores `.md` names like the core, `editor.spec.ts` and `find.spec.ts` seed `Opening.md`, and a new case opens a created Document. No new Rust test: the contract already has one (`tests/binder.rs:71`).

**Built-app check (one bounded attempt, narrowed).** The debug binary built and launched on an isolated KWin (`dbus-run-session kwin_wayland --virtual`, own XDG dirs, `timeout`). A real `lazuli new` Project with `Chapter 1.md`, `map.png` and `paper.pdf` printed `Chapter 1.md` from `lazuli tree`, which confirms the cause with the real core. The second run, with `state.json` seeded to reopen the Document, was cut off by a host restart that cleared the scratch folder, so there is no screenshot of the Document open. The Done test is narrowed to Rust (existing contract test), Vitest and Playwright proof; the built-app open is ticket 028's.

Timing: wall 1h06m, active 19m, user 0s, wait 46m, blocked 0s | implement 5m, audit 2m (1 round), gate 58m | tools 57 (8 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 124k | cost $1.59 sonnet-5-5 + $0.01 haiku-5-5
