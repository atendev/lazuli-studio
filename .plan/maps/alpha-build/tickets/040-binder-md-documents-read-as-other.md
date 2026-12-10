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
