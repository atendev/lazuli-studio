---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T02:50:24Z
---

## Question

Create the Cargo workspace, the Tauri 2 desktop shell and the React app so that `bun run ci` runs every gate on an empty skeleton.

## Decisions used

- Stack and layout: alpha-planning map Notes; [Testing and release](../../alpha-planning/tickets/009-testing-and-release.md); [Tauri platform research](../../alpha-planning/tickets/006-tauri-platform-research.md) (pin tauri-specta, scaffold with `create-tauri-app` and bun, the CI steps for bun are ours).
- Parts: `docs/core-architecture.md`, Parts.

## Tests

- `bun run ci` runs, in order: cargo fmt check, clippy `-D warnings`, cargo nextest, tsc, Biome lint and format check, Vitest browser (WebKit), mocked Playwright (WebKit), and the tauri-driver smoke suite.
- The smoke suite skips with a notice when Xvfb or WebKitWebDriver is missing, and fails instead when `CI=true`.
- One placeholder test per layer proves each runner works: a `lazuli-core` unit test, an assert_cmd test of `lazuli --version`, a Vitest browser component test, a Playwright spec with `mockIPC` injected by `page.addInitScript`, and a smoke test that launches the built app and reads its window title.

## Done when

- [ ] Cargo workspace with `crates/lazuli-core`, `crates/lazuli-cli`, `apps/desktop`, `rust-toolchain.toml` pinned; `lazuli-core` has no Tauri dependency.
- [ ] `apps/desktop` is a Tauri 2 app with a React + Vite + TypeScript front end, bun as package manager, tauri-specta pinned to one exact version, app icons generated from `design-system/logo/app-icon/`, and decorations left on.
- [ ] `wizard.sh` at the repo root installs Xvfb and WebKitWebDriver for local smoke runs (it stops and waits for the human steps; no sudo from the agent).
- [ ] Root `fixtures/` folder exists with a README that states the rules: hand-written Projects and Obsidian goldens only, goldens recaptured by hand, the 10k-word chapter generated at test time, tests copy a fixture into a temp folder and never write to `fixtures/`.
- [ ] `CHANGELOG.md` (Keep a Changelog, with an Unreleased section) and a one-line pointer to it in the README.
- [ ] Version script `scripts/bump-version` sets one version in every `Cargo.toml`, `package.json` and `tauri.conf.json`, and refuses to run when they disagree. Test: a disagreeing fixture makes it exit non-zero.
- [ ] **Done test:** on a clean checkout, `bun install && bun run ci` exits 0 on Linux, and `bun run tauri dev` opens an empty window (checked on a virtual display, never on the user's desktop).

## Notes

The `.gitignore` already exists. The prototype in `.plan/maps/alpha-planning/assets/002-editor-prototype/` is a reference for the Tauri and bun wiring, not code to copy wholesale.
