# Changelog

All notable changes to Lazuli are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- End-to-end suites: mocked Playwright specs for every v0.1.0 flow (`apps/desktop/tests/e2e/flows.json` lists them) and a tauri-driver smoke suite that checks the disk for a new Project, a saved edit, an outside edit and a rename with its link rewrite. `bun run scripts/smoke.ts [app path]` runs it against any built app.
- Workspace scaffold: Cargo workspace, Tauri 2 desktop shell, React front end, and `bun run ci` with every gate.
- Focus mode (View > Focus mode, F11; Esc leaves): full screen with only the text, a fading Esc hint and a faint word count footer.
- Formatting commands and shortcuts for every form v0.1.0 writes: inline marks, headings, quotes, lists, scene break and links (`docs/formatting-shortcuts.md`).

### Fixed

- Enter at the end of a line adds one line, not two, and works in an empty Document.
- Closing the terminal that runs Lazuli saves and exits, and a window whose web process has died can still be closed.
- Clicking while a scroll is still gliding places the cursor instead of selecting the text that slid past.
- The AppImage checks spelling: it now bundles enchant's hunspell provider and libhunspell. Dictionaries still come from the system.
- Clicking in a long Document after scrolling no longer jumps back to the old cursor and selects the text in between.
- Scrolling a long Document no longer moves the text back or forward by itself near headings, code and scene breaks.
