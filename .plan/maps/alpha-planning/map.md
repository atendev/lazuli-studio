# Alpha planning

## Destination

A build-ready plan for Lazuli v0.1.0: scope, format, editor engine, architecture, testing and release are all decided. The last ticket creates the alpha-build implementation map.

## Notes

- Lazuli is a Scrivener-style manuscript app on Tauri 2 with a Rust core. Product background: `docs/naming.md`. Design system: `design-system/`.
- Settled while charting (2026-12-09):
  - Lazuli has its own project format: a folder of Markdown files that can live inside an Obsidian vault. Scrivener projects come in through a one-way importer. See `docs/adr/0001-native-markdown-project-format.md`.
  - The scriv-spec (`docs/scriv-spec/`) is a reference for features and behaviour, and it describes what the importer reads. Its round-trip MUST rules apply to the importer's reading side only. Follow its reading rules in `AGENTS.md`: never load the whole spec.
  - Binder order and Lazuli-only data go in a hidden `.lazuli/` folder. Metadata goes in frontmatter. Document syntax is Obsidian-flavoured Markdown plus small documented extensions.
  - v0.1.0 is native only: New project (one blank template: Manuscript, Research, Trash), open, binder add, rename, reorder and trash, Markdown editing, atomic saves. Scrivener import (binder plus text, basic formatting, import report) is v0.2.0.
  - Stack: React UI, bun, Cargo workspace with `crates/lazuli-core`, `crates/lazuli-cli` and `apps/desktop`. Develop on Linux. Core tests in CI on Windows, macOS and Linux. v0.1.0 ships unsigned Linux builds only.
  - Writing must feel as seamless as possible. Extra backend work is fine. The engine is chosen by prototype, not by assumption.
- Glossary: `CONTEXT.md`. Every screen a decision implies goes in `docs/needed-screens.md`, with light and dark versions.
- Skills for grilling tickets: grilling, domain-modeling. Write user-facing text with unslop.

## Decisions so far

- [Editor engine research](./tickets/001-editor-engine-research.md) — only CodeMirror 6 live preview keeps unchanged lines byte-identical; TipTap and Milkdown reformat on save; every engine needs our own Obsidian syntax; Linux IME preedit is off in wry.
- [Obsidian conventions research](./tickets/003-obsidian-conventions-research.md) — flat frontmatter with Obsidian types; no Documents under `.lazuli/`; safe file names; Lazuli must survive Obsidian rewriting files at any time.
- [Editor feel prototype](./tickets/002-editor-feel-prototype.md) — CodeMirror 6 live preview, markers hidden until the cursor touches them, frontmatter as a "Properties" pill; unedited saves are byte-identical, TipTap reformats on save; IME and spellcheck still unverified.
- [Markdown dialect](./tickets/005-markdown-dialect.md) — Obsidian syntax plus two extensions built from it (Comments `==anchor==%%note%%`, note colours `%%🔵 note%%`); emoji palette colours; shortest unique path-ending links; v0.1.0 renders the part of a kept form it knows and shows the rest as source; note text uses a reversible `%` encoding.
- [Obsidian behaviour check](./tickets/011-obsidian-behaviour-check.md) — `.lazuli/` is invisible to Obsidian and never touched; a Properties edit rewrites the whole frontmatter (comments dropped, flow lists to block, quoting and numbers normalized, key order and unknown keys kept); external writes show live and an external frontmatter change survived a later Obsidian edit.
- [Project format](./tickets/004-project-format.md) — `.lazuli/project.json` marks a Project; Manuscript/Research/Trash sections, attachments in `Research/Attachments/`; ULIDs only in `.lazuli/binder.json` with a hash cache and a `missing` list; flat frontmatter (`synopsis`, `label`, `status`, `keywords`, `compile`); notes in `.lazuli/notes/<id>.md`; nine-step reconcile for outside changes; restore state and the open-Projects list in app data `state.json`.
- [v0.1.0 feature scope](./tickets/007-v010-feature-scope.md) — native title bar and menu, one window per Project with several open; binder, breadcrumb, one editor pane, find/replace in the open Document, status bar with words and save state, basic focus mode, View menu theme and zoom; inspector, corkboard, outline, Scrivenings, split editor, command palette and settings window later; vault parts out (`docs/v010-scope.md`).
- [Testing and release](./tickets/009-testing-and-release.md) — core test-first on temp folders with proptest and insta; Vitest browser and Playwright on WebKit, tauri-driver smoke under xvfb, manual IME/spellcheck list; private GitHub, Linux CI every push via `bun run ci`, 3-OS core on main; one version `0.1.0-alpha.N` then `v0.1.0`; hand-written changelog; a `v*` tag builds AppImage + .deb into a private draft release; 8-item done list.
- [Project format](./tickets/004-project-format.md) — `.lazuli/project.json` marks a Project; Manuscript/Research/Trash sections, attachments in `Research/Attachments/`; ULIDs only in `.lazuli/binder.json` with a hash cache and a `missing` list; flat frontmatter (`synopsis`, `label`, `status`, `keywords`, `compile`); notes in `.lazuli/notes/<id>.md`; nine-step reconcile for outside changes; restore state and the open-Projects list in app data `state.json`.
- [v0.1.0 feature scope](./tickets/007-v010-feature-scope.md) — native title bar and menu, one window per Project with several open; binder, breadcrumb, one editor pane, find/replace in the open Document, status bar with words and save state, basic focus mode, View menu theme and zoom; inspector, corkboard, outline, Scrivenings, split editor, command palette and settings window later; vault parts out (`docs/v010-scope.md`).
- [Testing and release](./tickets/009-testing-and-release.md) — core test-first on temp folders with proptest and insta; Vitest browser and Playwright on WebKit, tauri-driver smoke under xvfb, manual IME/spellcheck list; private GitHub, Linux CI every push via `bun run ci`, 3-OS core on main; one version `0.1.0-alpha.N` then `v0.1.0`; hand-written changelog; a `v*` tag builds AppImage + .deb into a private draft release; 8-item done list.
- [Tauri platform research](./tickets/006-tauri-platform-research.md) — pinned tauri-specta plus channels; temp file, persist, fsync; watch parent folders; build Linux packages on Ubuntu 22.04; webview text input still unverified.

## Not yet specified

- Scrivener importer (v0.2.0): RTF to Markdown pipeline, what maps and what goes in the import report, the import screen. Depends on the Markdown dialect ticket.
- Roadmap after v0.1.0: which scriv-spec rows (labels, snapshots, targets, corkboard, compile, search) land in which version, and how each stores its data in the native format.
- Project templates: the user's own templates and a template picker.
- Backups and snapshots for native projects, and whether git plays a part.
- Compile and export for native projects (Pandoc, Typst, or the libraries in scriv-spec Appendix A).

## Out of scope

- Obsidian integrations (plugin, live links into a vault, sync). Only format compatibility is in scope for now.
- Writing `.scriv` projects (export back to Scrivener). The importer is one-way.
- Signed macOS and Windows releases, and mobile apps.
