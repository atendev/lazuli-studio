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

Branch `t3/live-preview-obsidian-forms`, tag `wfm-alpha-build-019-1796914844`. Council round count so far: 0 (no audit run). Seats: Claude only (`single-mode`). Screens row is already `done` (mock approved 2026-12-10), so no mock is needed.

**Done (in `apps/desktop/src/livePreview/`, committed):**
- `linkIndex.ts` + test: TS port of core `LinkIndex`, passes `fixtures/links/resolution.json`; `targetsOf(tree)` builds Project paths (`Manuscript/…`, `Research/…`, Trash left out; names carry `.md`).
- `noteEncoding.ts` + test: exhaustive round trip to length 7 (stands in for the proptest; no Rust encoder exists or is needed).
- `grammar.ts`: nodes `WikiLink`, `Embed` (with `WikiMark`), `FootnoteRef`, `AnnotationBlock`, `MathBlock` (block parser with lookahead, unclosed opener stays text). Checked by a scratch parse; no unit test yet.
- `projectLinks.ts`: `ProjectLinks` holder (setTree, resolveDocument, resolveImage, open, notify, imageUrl), `projectLinksFacet`, `linksChanged` effect, `projectLinks(links)` extension with the click handler.
- `decorations.ts`: wikilink marks (missing style class `lp-missing`), image block widget (`kind: "block"`), embed and Markdown image handling, highlight emoji mark `lp-hl-emoji`, kept source blocks for `AnnotationBlock` and `MathBlock`. Uncommitted at the time of this note: the edits after `dfbcd27`; the wip commit holds them. `tsc` and the 78 existing livePreview tests pass.

**Left, in order:**
1. `livePreview.css`: `.lp-wiki`, `.lp-missing` (tertiary text, dashed underline, as the mock's `.missing`), `.lp-embed-src`, `.lp-hl-emoji` (mono, tertiary), `.lp-image` (block, margin-top .5em, `max-width:100%`, radius 4px), `.lp-image-broken`.
2. Wire `ProjectWindow.tsx` (small edit): create `ProjectLinks(path => convertFileSrc(joinPath(view.path, path)))`, call `setTree` on every tree change, set `open` to `requestSelect` plus expand parent Folders, set `notify` to a transient status-bar message; pass `projectLinks(links)` in the controller's `extra` array.
3. Fixture rows in `fixtures/dialect/live-preview.json` (plus a `project` field for the tests, via `testing.ts` accepting the facet): highlight and `<mark>`, coloured highlight, `[[Name]]`, `[[Name|text]]`, `[[Name#Heading]]`, block link, missing link, Comment, Annotation, coloured Annotation, callout, task, footnote forms (`^[ ]`, `[^1]`, `[^1]: x`), table, `$$` block, tags, HTML, image with and without `|400`, Markdown image, missing image, remote image, other embed. `fixtures.test.ts` needs the context.
4. Tests: layout test (image keeps its height when the cursor shows its source; use a data-URI `imageUrl`), hidden-marker reveal when a selection touches a wikilink or embed, click test, Playwright mocked IPC (a link click sends `document_open`; `useRestoreState` stays the only `flush_request` handler).
5. Rust: `WindowHost::allow_project_assets(&Path)` (default no-op) called from `place_in_window` in `apps/desktop/src-tauri/src/shell.rs`; `TauriHost` impl uses `app.asset_protocol_scope().allow_directory(root, true)`; add the `protocol-asset` feature to `tauri` in `Cargo.toml` and `assetProtocol` in `tauri.conf.json`; a shell test with a recording host.
6. One bounded built-app attempt (about 25 calls, see ticket 014's report); else narrow the Done test and surface a task blocked by ticket 028.
7. Council audit, decision report to `.plan/maps/alpha-build/assets/019-ui-live-preview-obsidian-forms-report.md`, commit, push, PR against `wayfinder/alpha-build-master`, link it, resolve the ticket (`## Answer`, Timing close, delete this section).

**Could become their own ticket:** the Rust asset-protocol scope (item 5), and the image block with its layout test (items 1 and 4, image part).

**Read first:** `livePreview/decorations.ts` (the `embed` and `wiki` helpers), `projectLinks.ts`, `testing.ts`, `fixtures/dialect/live-preview.json`.
