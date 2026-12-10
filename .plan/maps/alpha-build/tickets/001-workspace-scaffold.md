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

## Handoff

Branch `t3/alpha-build-workspace-scaffold`; the `wip:` commit holds all work (SHA via `git log -1`). Last audit round: 0 (council not run yet).

**Done:** Cargo workspace (`lazuli-core`, `lazuli-cli`, `apps/desktop/src-tauri`), `rust-toolchain.toml` 1.98.0, tauri-specta pinned `=2.0.0-rc.30` (specta `=2.0.0-rc.29`, specta-typescript `=0.0.16`), typed `app_version` command with generated `apps/desktop/src/bindings.ts`, React/Vite app, icons from `design-system/logo/app-icon`, `scripts/ci.ts` (all gates in order), `scripts/bump-version` with bun test, `wizard.sh`, `fixtures/README.md`, `CHANGELOG.md`, README pointer, biome.json. Placeholder tests: core unit, assert_cmd, Vitest browser, Playwright with real `mockIPC` via `addInitScript`, wdio smoke.
**Verified here:** `LAZULI_BROWSER=chromium bun run ci` passes (smoke skipped with notice, no Xvfb/WebKitWebDriver/tauri-driver). `tauri dev` opened the window on an isolated virtual KWin and showed "Version 0.0.0" over typed IPC.
**Known gap:** Playwright WebKit cannot run on this Arch host (needs Ubuntu libicu74, libxml2.so.2, libjxl 0.8, libbacktrace). Plain `bun run ci` stops at the Vitest WebKit gate here. Smoke suite is unrun (wdio 9.33.1 pinned; tauri-driver not installed). Say both in the report; the master's CI on Ubuntu runs them.
**Left, in order:**
1. Run `council-audit` (round 1) on the diff against Done when. Check: wdio config `tauri:options` and `tauri-driver` use are right, `scripts/ci.ts` stays on `.tools/bin` PATH for nextest (`.tools/` is gitignored; download nextest from get.nexte.st), Cargo bundle config.
2. Fix problems, loop to APPROVE (max 5 rounds).
3. Write decision report to `.plan/maps/alpha-build/assets/001-workspace-scaffold-report.md` (skip unslop).
4. Run the Timing close, write `## Answer`, delete this Handoff section, commit. No push (no remote).
**Read first:** `scripts/ci.ts`, `apps/desktop/wdio.conf.ts`, `apps/desktop/src-tauri/src/lib.rs`, `apps/desktop/vitest.config.ts`.
