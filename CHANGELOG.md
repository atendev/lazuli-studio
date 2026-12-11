# Changelog

All notable changes to Lazuli are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- End-to-end suites: mocked Playwright specs for every v0.1.0 flow (`apps/desktop/tests/e2e/flows.json` lists them) and a tauri-driver smoke suite that checks the disk for a new Project, a saved edit, an outside edit and a rename with its link rewrite. `bun run scripts/smoke.ts [app path]` runs it against any built app.
- Workspace scaffold: Cargo workspace, Tauri 2 desktop shell, React front end, and `bun run ci` with every gate.
- Focus mode (View > Focus mode, F11; Esc leaves): full screen with only the text, a fading Esc hint and a faint word count footer.
- Formatting commands and shortcuts for every form v0.1.0 writes: inline marks, headings, quotes, lists, scene break and links (`docs/formatting-shortcuts.md`).
