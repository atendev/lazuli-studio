---
type: task
blocked_by: ["018", "009"]
assets: []
claimed_by: wfm-alpha-build-master-1796914844
claimed_at: 2026-12-10T15:01:10Z
---

## Question

Build the Obsidian forms in the live preview: highlights, Document links and their resolution, Comments, Annotations, callouts, tasks, footnotes, tables and math as source blocks, images and the other kept forms.

## Decisions used

- [Markdown dialect](../../alpha-planning/tickets/005-markdown-dialect.md): `docs/markdown-dialect.md`, the Feature table, Kept forms in v0.1.0, Palette, Lazuli extensions, Links between Documents, Images.
- [Live preview scope](../../alpha-planning/tickets/014-live-preview-scope-v010.md): forms in detail (task lists as text, source blocks for tables, math and multi-line `%%`, project images render, remote and other embeds are source).
- Build decisions made for this map: the UI resolves wikilinks itself from the Binder tree it already holds, with the same rules as the core, proved by the shared `fixtures/links/` parity test. The shell adds each opened Project to the Tauri asset protocol scope so project images load, with no new core command. Clicking a link opens the Document; a missing link shows a status message.
- Input, not a blocker: [Dialect check in Obsidian](../../alpha-planning/tickets/012-dialect-check-in-obsidian.md) (emoji highlight colours, Comment rendering, partial-path links, rename). Read `docs/markdown-dialect.md` again at the start; if the check has changed a form, build the corrected form. The footnote fallback to `[^1]` would change the footnote rows.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- Editor live preview (completed here)

## Tests

- Fixture tables in `fixtures/dialect/` for each form: default highlight and `<mark>`, coloured highlight (renders default with the emoji as a character), `[[Name]]`, `[[Name|text]]`, `[[Name#Heading]]`, block link, missing link, Comment `==a==%%n%%` (anchor highlight, note source), Annotation and coloured Annotation (source), callout and task line (list or quote with source part), footnote forms, table and `$$` math (source block), tags, HTML, image embed with and without `|400`, missing image, remote image, other embed.
- Link resolution parity: the TS resolver and the Rust `links` module both pass every case in `fixtures/links/` (a CI test runs the Rust side with `lazuli` and compares).
- The `%` note encoding: proptest that decoding an encoded note returns it, and an encoded note holds no `%%` in its body (the dialect's rule), so a Comment typed in the editor never ends early.
- Image block keeps its height when the cursor shows its source line (layout test).
- Playwright (mocked IPC): a link click sends `document_open` for the resolved Document.

## Done when

- [ ] Every row of the dialect's Feature table and the second table has its v0.1.0 behaviour in the editor.
- [ ] **Done test:** the whole fixture set renders as the approved mock shows in light and dark, no kept form loses a character on save, and the Rust and TS link resolvers agree on every fixture.

## Notes

From ticket 018: the missing-Document link style needs the document list; `<mark>` is kept as source rather than a highlight and the highlight emoji stays visible; the image block and the fixture rows for highlight, comment and footnote belong here (018 left them out). From ticket 022: matches inside hidden markers (`.lp-hide`) must keep revealing their source when a selection touches them.

## Handoff

Branch `t3/live-preview-obsidian-forms-2` (from `f991d10`), tag `wfm-alpha-build-019-1796914844`. Council audit rounds run: 0. Seats: Claude only (`single-mode`). Screens row already `done`.

**Done (committed, tests green with `LAZULI_BROWSER=chromium`):**
- All of the earlier handoff's items 1 to 5: CSS for links, embeds and images; `ProjectWindow.tsx` wiring (`windowLinks.ts` holds `createProjectLinks` and `ancestorFolderIds`; link open expands parent Folders; a missing link shows in the status bar for 4 s); 31 new rows in `fixtures/dialect/live-preview.json` (`project` field, `testing.ts` `planOf(text, cursor, project)`); `projectForms.test.ts` (image layout keeps tops and height, hidden-marker reveal for wikilink and embed, link click); `tests/e2e/links.spec.ts` (Playwright, click opens `doc2`, missing link message); Rust `WindowHost::allow_project_assets` with `protocol-asset` feature, `assetProtocol` in `tauri.conf.json` and a recording-host test (`cargo test --test shell` passes, 25 tests).
- Fixes found on the way: block widgets cannot come from a view plugin, so image blocks are now `imageBlocksField` in `decorations.ts`; the plugin now redraws on `linksChanged`; `.lp-embed-src` has `line-height: 0` so the source line keeps its height; `targetsOf` also accepts a Document named without `.md`.

**Left, in order:**
1. `bun run ci` with `LAZULI_BROWSER=chromium` (clippy, fmt, biome, full Vitest and Playwright); fix what fails. Not run yet.
2. Check `docs/needed-screens.md` row stays `done`; add `docs/markdown-dialect.md` note only if a form changed.
3. One bounded built-app attempt (about 25 calls; follow CLAUDE.md "Headless KWin": `dbus-run-session -- kwin_wayland --virtual --socket wl-agent`, own XDG dirs, `timeout`, never kill a parent PID, check `pgrep -a kwin` after). If it fails, narrow the Done test and surface a task blocked by ticket 028.
4. Council audit (rounds start at 1), decision report at `.plan/maps/alpha-build/assets/019-ui-live-preview-obsidian-forms-report.md`, commit, push, PR against `wayfinder/alpha-build-master`, `link_pull_requests`, then `## Answer` in this file, Timing close, delete this section.

**Notes for the next thread:** ticket 040 fixes `kindOf` for `.md` names, so the e2e uses bare-title names and passes either way. Nothing else could split out now; the asset scope and image block are finished.

**Read first:** `livePreview/decorations.ts` (`embedSpec`, `imageBlocksField`), `projectForms.test.ts`, `windowLinks.ts`.
