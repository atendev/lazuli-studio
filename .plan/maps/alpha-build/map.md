# Alpha build

## Destination

A runnable Lazuli v0.1.0: a native-Project desktop app on Tauri 2 with a Rust core, a CodeMirror 6 live preview editor, the Binder, auto-save and outside-change handling, built and tested to the done list in the testing and release decision, with unsigned Linux packages in a private draft release.

## Notes

- This map turns the settled planning map ([alpha-planning](../alpha-planning/map.md)) into build tickets. Every decision is made there. A build ticket names the decision tickets and docs it builds from and does not reopen them. If a build ticket finds a decision wrong, stop and raise it instead of working around it.
- Source pages: `docs/core-architecture.md`, `docs/project-format.md`, `docs/markdown-dialect.md`, `docs/v010-scope.md`, `docs/needed-screens.md`. The glossary is `CONTEXT.md`. The design system is `design-system/`.
- Build order: foundations (001 to 003), core modules (004 to 011), desktop shell (012 to 014), UI (015 to 027), end to end and release (028 to 031). The frontier changes as tickets resolve; the order is only a guide.
- Tickets that touch Rust work test-first (the `tdd` skill) on temp folders with proptest, insta and assert_cmd, run by cargo nextest. UI tickets ship their Vitest browser (WebKit) and mocked Playwright tests in the same commit. Fixtures live in the root `fixtures/` folder and are never written to by tests.
- **Screens.** A UI ticket that has a `## Screens` section owns those rows of `docs/needed-screens.md` (the Build ticket column says which). It designs them first with a light version on top and a dark version below, takes any visual choice to the user through a private mock artifact, then marks the rows `done` and builds. Agents never use the user's real screen: GUI checks run on a virtual display (see the global rules) or from a localhost URL.
- **Inputs from the planning map that are still open.** They are not in any ticket's `blocked_by`, because the tickets are in another map.
  - [Dialect check in Obsidian](../alpha-planning/tickets/012-dialect-check-in-obsidian.md): not a blocker. Tickets 009 and 019 read `docs/markdown-dialect.md` again when they start and build to the corrected page if the check has an Answer. A disagreement found later becomes a follow-up ticket here. The footnote form `^[…]` and the emoji colours are the likeliest to change.
  - [IME and spellcheck check](../alpha-planning/tickets/013-ime-and-spellcheck-check.md): a blocker for ticket 027 only. Do not claim 027 until that ticket has an Answer. Its result also feeds the manual checklist in ticket 030.
- Ticket 002 asks the user before it creates the private GitHub repo. Until then, planning and build commits stay local. Ticket 031 asks before pushing the release tag.
- Skills: `tdd` for core modules. Write user-facing text with unslop.

## Decisions so far

- [Alpha planning](../alpha-planning/map.md) — scope, format, dialect, engine, architecture, testing and release are decided; nothing is reopened here.
- Map decisions made while charting (2026-12-10, no ticket):
  - The CLI grows with the core. Each core ticket adds its `lazuli` commands and tests them with assert_cmd, so there is no separate CLI ticket.
  - Image paste and `attachment_add` are not in v0.1.0 (the scope table does not list them). Project images already in the Project render. The `attachments` module and the `Research/Attachments/` writer come later.
  - The blank template has empty label and status lists, which the format allows, because v0.1.0 has no inspector to use them.
  - A Folder's own text is not editable in v0.1.0 (selecting a Folder shows an empty state), so the core never creates the Folder text file in this version.
  - Formatting commands are keyboard shortcuts only (no toolbar and no Format menu in the scope).
  - The About dialog is a small window that loads a React route, so its design can be built. Empty Trash is a native confirmation with designed wording.
  - The UI resolves wikilinks from the Binder tree it holds, with the same rules as the core and a shared `fixtures/links/` parity test. Project images load through the Tauri asset protocol scoped to the open Project.
- [Workspace scaffold](./tickets/001-workspace-scaffold.md) — Cargo workspace, Tauri 2 + React app and a nine-gate `bun run ci` are in place. The WebKit gates and smoke suite are unrun locally and first run on Ubuntu CI (ticket 002).
- [GitHub repo and CI](./tickets/002-github-repo-and-ci.md) — private repo `atendev/lazuli-studio` created and `main` pushed. The first `main` run is green on Linux (WebKit gates and smoke suite included), Windows core and macOS core. A deliberately broken throwaway-branch commit failed at `cargo fmt check` and the revert passed. `ubuntu-22.04` kept, `tauri-driver` pinned to 2.2.0. A `main` push costs about 22 billed minutes, so about 90 main pushes a month fit in the free plan.
- [Core foundations](./tickets/003-core-foundations.md) — `error`, `events`, `names`, `atomic` and `frontmatter` are in `lazuli-core`. `fold` uses std case mapping run until stable, not the `caseless` crate, whose Unicode tables lag. Control characters are blocked as well. `CoreError::exit_code()` is added for the CLI.
- [Core project and app state](./tickets/004-core-project-and-app-state.md) — project (create/open/close/format check/upgrade with backup and rollback, registry by canonical path, AlreadyOpen as an Ok result) and app_state are in lazuli-core; `lazuli new` and `lazuli tree` exist; usage errors now exit 1.
- [Core binder](./tickets/005-core-binder.md) — `binder` and `index` modules, typed `BinderChanged.tree`, and the CLI `add`, `tree`, `rename`, `move`, `trash`, `put-back` and `empty-trash`. An insta snapshot checks the Done scenario against the disk. Empty Trash keeps the tree pruned if `binder.json` cannot be written, because system-trash moves cannot be undone.
- [Core document save](./tickets/007-core-document-save.md) — `document` has open, the encoding envelope, save with a base hash, `save_copy` and the CLI `cat` and `save`. Text equal to the disk text writes nothing, so an unedited mixed-ending file is never rewritten. The merge branch is a stub `Conflict`, and `Merged` is declared for ticket 008.
- [Core reconcile](./tickets/006-core-reconcile.md) — a missing Item has no kind, so step 3 matches by path alone and step 5 infers a Folder from another missing Item's parent. A second run reports nothing because reconcile refreshes hashes of edited files. Unknown binder keys survive going missing. Biome skips `fixtures/`.
- [Core merge, resolve, snapshots](./tickets/008-core-merge-resolve-snapshots.md) — `merge` (using `similar`; adjacent-line edits merge, the frontmatter is one hunk), `snapshots`, `document_resolve`, `snapshot_write`, `snapshot_base` and `document_recreate` are in. A save from a stale base now returns Merged or Conflict, and `ResolveOutcome::Missing` was added. Retention keeps 20 and deletes only plain file names it wrote. The CLI has `snapshot`, hidden `merge` (exit 10 on conflict) and `save --base-file`.
- [Core links and rename journal](./tickets/009-core-links-and-rename-journal.md) — `links` resolves and rewrites only the links that stop resolving, and `journal` makes rename, move, Trash and put back crash-safe. The 20-Document Done test passes. Known limits: Folder text files are not linked, image links are not rewritten, and a crash between the disk rename and the `binder.json` write is left to reconcile's hash match.
- [IPC for Projects and windows](./tickets/012-ipc-project-and-windows.md) — shell logic sits behind `WindowHost` and `Outbox` traits and core types are mirrored as DTOs, so commands return `CoreErrorDto` and core stays free of Tauri and specta. `main` is the start window and `project-N` are Project windows. A closed window is forgotten, while quit and any exit request keep the open list. A failed launch reopen is returned once by `launch_report`. A CI gate checks that `bindings.ts` is current.
- [Kill mid-save test](./tickets/011-kill-mid-save-test.md) — hidden `lazuli save-loop` plus `crates/lazuli-cli/tests/kill_mid_save.rs` (in `lazuli-cli`, not core, because the binary lives there). It makes 200 kills over 100 rounds. Half are timed from the temp file's appearance, so they land mid-write. Both mutation checks fail the test.
- [Core watcher](./tickets/010-core-watcher.md) — `watch` runs a 200 ms debounced watcher into one worker per Project that shares the command lock. `binder.json` is reloaded when its content differs from memory, `document_changed` is sent once per base and disk hash, and the poll fallback logs when it starts. `document_recheck` leaves the base so a dirty editor still merges, and `lazuli watch` prints JSON lines and stays quiet for its own saves.
- [Native menu](./tickets/013-native-menu.md) — the menu bar is a data table in `menu.rs` built into the Tauri menu by `native_menu.rs`. A Rust test checks every item, shortcut and action against the `docs/v010-scope.md` accelerator table. Open Project and New Project use native dialogs, Theme and Zoom write prefs, and Empty Trash confirms first (placeholder wording).

## Not yet specified

- Core word counter and its parity test with the UI counter. It arrives with the outline and targets, after v0.1.0.
- Alpha cadence: how many `v0.1.0-alpha.N` builds the user wants before `v0.1.0`. Ticket 029 makes the first one possible; later ones are cut on request.
- Whether the macOS and Windows core run stays inside the free minutes. Ticket 002 measured one `main` push at about 22 billed minutes (macOS counts 10x), which fits roughly 90 pushes a month. The billing API needs the `user` scope, so check the GitHub billing page after a few more pushes.

## Out of scope

- The Scrivener importer (v0.2.0) and its screens. See the alpha-planning map's Not yet specified.
- Image paste into a Document, the inspector, corkboard, outline, Scrivenings, split editor, command palette, settings window, project search and snapshot UI. They are listed as later in `docs/v010-scope.md` and `docs/needed-screens.md`.
- Everything in the alpha-planning map's Out of scope: Obsidian integrations, writing `.scriv` projects, signed macOS and Windows releases, mobile apps.
