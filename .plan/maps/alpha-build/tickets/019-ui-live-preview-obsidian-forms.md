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

## Answer

Every Obsidian form of the dialect's Feature table now has its v0.1.0 behaviour in the live preview: highlights (default, `<mark>` as source, coloured with the emoji kept), `[[Name]]`, `[[Name|text]]`, `[[Name#Heading]]` and block links with a missing-link style, Comments and Annotations as source, callouts, tasks, footnotes, tables and math as source blocks, Project images as a block under their line, and remote and other embeds as source. The UI resolves links itself from the Binder tree (`linkIndex.ts`, `projectLinks.ts`, `windowLinks.ts`); a click opens the Document, expands its parent Folders, and a missing link shows in the status bar for 4 s (a save failure is never hidden by it). The shell adds each opened Project to the asset protocol scope (`WindowHost::allow_project_assets`, `protocol-asset`, `assetProtocol` in `tauri.conf.json`), so images need no new core command. Image blocks are a state field (`imageBlocksField`) because a view plugin cannot make block widgets.

Proof: 31 new rows in `fixtures/dialect/live-preview.json`; the shared `fixtures/links/resolution.json` passes in the Rust and TS resolvers; layout test (image block keeps its height and every line its top when the cursor shows the source); hidden-marker reveal for wikilink and embed; `mockFidelity.test.ts` compares a Document link, a missing link and the image block with the approved mock in light and dark; Playwright link click opens the Document; Rust asset-scope test (once per Project). Local gates: fmt, clippy, nextest 408, Biome, Vitest 236, Playwright chromium 18. Council: one Claude seat, round 1 DISAPPROVE 7 (no mock check), round 2 APPROVE 8; 3 minor problems declined. Report: `assets/019-ui-live-preview-obsidian-forms-report.md`.

Done test narrowed: the built-app check of the forms and the asset-protocol images did not run. An isolated KWin run showed the Binder in the real webview, but KWin's Remote Control prompt blocks xdotool and the host has no tauri-driver. A new task, blocked by ticket 028, covers it.

Timing: wall 1h38m, active 38m, user 0s, wait 0s, blocked 0s | setup 39s, implement 33m, audit 4m (2 rounds) | tools 152 (7 subagent) | limits 0, compactions 0, handoffs 2 | ctx peak 163k | cost $5.72 sonnet-5-5
