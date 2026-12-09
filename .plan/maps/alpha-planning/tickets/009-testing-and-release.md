---
type: grilling
blocked_by: ["006"]
assets: ["009-testing-and-release-report.md"]
claimed_by: wayfinder-master-1796824780
claimed_at: 2026-12-09T22:33:14Z
---

## Question

How is v0.1.0 tested and released? Settled: develop on Linux, core tests in CI on all three systems, unsigned Linux builds only.

## Done when

- [x] Test layers decided: core unit and integration tests on temp folders, UI tests (component and end-to-end, and with what tool), fixture policy.
- [x] Versioning and changelog rule, and what "v0.1.0 is done" means as a checklist.
- [x] Release artifact and where it is published.

## Answer

Decided by the user in a grilling interview on 2026-12-09 (16 questions over three rounds, then confirmed). The full decision record is in [the decision report](../assets/009-testing-and-release-report.md).

### Test layers

- **Core (`lazuli-core`, `lazuli-cli`).** Work is test-first, red-green (the `tdd` skill). Unit tests sit in each module. Integration tests in `crates/*/tests/` give each test its own `tempfile` folder. proptest covers the invariants: an unedited save is byte-identical, the `%` note encoding reverses exactly, and a Properties rewrite keeps key order and unknown keys. insta snapshots cover parser and frontmatter output. assert_cmd covers the CLI. The runner is cargo nextest.
- **Data safety test.** A core integration test kills a process partway through a save. The target file must then be either the old version or the new one, never a mix. Main-thread detail, not asked of the user: the test runs the CLI in a save loop as a child process and kills it with `std::process::Child::kill` (SIGKILL on Unix, TerminateProcess on Windows), so it runs on all three systems with the other core tests. After the next open, no temp file may be left beside the target.
- **UI components and editor.** Vitest browser mode runs on Playwright's WebKit engine, because it is close to the WebKitGTK that ships. CodeMirror gets real layout and selection there. jsdom is not used. A UI ticket ships its tests in the same commit, in any order.
- **End to end.**
  - Playwright WebKit runs the frontend against the Vite build, with Tauri IPC mocked. The mock runs inside the page: a test-only entry (or `page.addInitScript`) calls `mockIPC` from `@tauri-apps/api/mocks` before the app loads, because Playwright specs run outside the browser. It covers every v0.1.0 flow: New project, open, binder add, rename, reorder and trash, edit, save.
  - A small tauri-driver + WebdriverIO smoke suite runs the real built app on Linux under xvfb. It checks the result on disk: a new project creates the expected folder, an edit saves, a rename renames the file.
  - Locally, `bun run ci` skips the smoke suite with a notice when Xvfb or WebKitWebDriver is missing. When `CI=true`, a missing tool fails the run instead of skipping, so the suite always runs in CI. A `wizard.sh` in the first build ticket installs both for anyone who wants them locally. No headless compositor is started on the user's session.
  - A manual checklist at `docs/release-checklist.md` covers what no tool can reach: IME (fcitx5), spellcheck, scrolling a 10k-word chapter in the AppImage and the raw binary, light and dark, and the hidden Linux GPU fallback switch from the Tauri platform research.
- **Fixtures.** One root `fixtures/` folder is shared by Rust and TS tests. It holds small hand-written projects and goldens captured from real Obsidian (as in the Obsidian behaviour check). Goldens are recaptured by hand, and only when Obsidian's behaviour changes. The 10k-word chapter is generated at test time and never committed. No real manuscripts go in. A test copies a fixture into a temp folder before touching it and never writes to `fixtures/`.

### CI

- The code moves to a **private GitHub repo**. The first ticket on the alpha-build map creates it (`gh repo create --private`), pushes `main`, and adds the workflow. That ticket asks the user before creating the repo. Until then, planning commits stay local.
- **Every push, on `ubuntu-22.04`:** cargo fmt check, clippy `-D warnings`, cargo nextest, tsc, Biome lint and format check, Vitest browser, mocked Playwright, and the tauri-driver smoke suite under xvfb. The job calls `bun run ci`, the same script a developer runs locally.
- **Pushes to `main` only:** core tests (`cargo nextest run -p lazuli-core -p lazuli-cli`) on `windows-latest` and `macos-latest`. On a private repo, macOS minutes count 10x against the monthly free minutes, so branch pushes skip them. Whether main pushes alone stay inside the quota hasn't been measured. If they don't, the first build ticket raises it with the user.
- No coverage threshold and no pre-commit hook. Rust is pinned in `rust-toolchain.toml`, and the bun version is pinned in CI (`oven-sh/setup-bun`).

### Versioning and changelog

- One version for every crate, `package.json` and `tauri.conf.json`, set by a single bump script. Main-thread detail: the script refuses to run when they disagree.
- Builds handed to the user for testing are tagged `v0.1.0-alpha.N`. The release is `v0.1.0`. After it come 0.1.x for fixes and 0.2.0 for the Scrivener importer. Before 1.0, any minor version may change the project format.
- `CHANGELOG.md` is hand-written in Keep a Changelog format, with an Unreleased section. A commit that changes what a user sees adds its line in the same commit. The release renames Unreleased to the version and date. Entries are written for users, not developers.

### Release artifact and publishing

- An x86_64 **AppImage and .deb**, built on `ubuntu-22.04` so the glibc floor stays low. No rpm, AUR, arm or signed builds in v0.1.0.
- Pushing a `v*` tag runs tauri-action. It builds both packages and attaches them to a **draft GitHub release**. A separate workflow step computes `SHA256SUMS` and uploads it, because tauri-action does not. Two more jobs, each on its own fresh `ubuntu-22.04` runner, check the packages: one installs the .deb and runs the smoke suite against the installed app under xvfb. The other installs `libfuse2` (or sets `APPIMAGE_EXTRACT_AND_RUN=1`) and runs the same suite against the AppImage.
- The user publishes the draft by hand once the manual checklist passes. v0.1.0 stays on the private repo, so only the user and invited collaborators can download it. Making the repo public is a later, separate decision.

### v0.1.0 is done when

1. Every v0.1.0 build ticket on the alpha-build map is resolved (the scope from the v0.1.0 feature scope ticket).
2. CI is green on the release commit: the full Linux set, plus core tests on Windows and macOS.
3. The kill-mid-save test passes, and no data-loss bug is open.
4. The Obsidian round-trip is rerun on the release build. A Lazuli project opened as a vault and edited in both apps has no damaged file.
5. The two install-check jobs, each on its own clean Ubuntu 22.04 runner, installed the .deb and the AppImage and passed the smoke suite. The AppImage also launches on Arch.
6. The manual checklist passes on Arch: IME, spellcheck, 10k-word scroll in the AppImage, light and dark, GPU fallback switch.
7. `CHANGELOG.md` has a 0.1.0 section, and the release notes list known issues.
8. The version was bumped by the script, `v0.1.0` is tagged, and the draft release is published.

### Excluded

These were offered in the interview and not chosen, or ruled out by the facts behind it: Vitest with jsdom, Playwright against the real Tauri webview (it can't drive WebKitGTK), tauri-driver on macOS (unsupported), coverage gates, pre-commit hooks, git-cliff, per-crate versions, local release builds (an Arch build raises the glibc floor), automatic publishing, rpm, AUR, a public repo or separate public releases repo for v0.1.0, and Codeberg.

Where the tools came from: the user picked options whose text named cargo nextest, tsc and Biome (CI gates), SHA256SUMS (release build), and a kill-mid-save test (done list). The user also confirmed a summary that named `rust-toolchain.toml`, bun pinned in CI, `docs/release-checklist.md` and the golden recapture rule. Implementation details added after the interview are listed in the decision report. They cover how the kill test kills, the bump-script check, the IPC mock injection, the `CI=true` no-skip rule, the separate `SHA256SUMS` step, and the two install-check jobs with their AppImage FUSE setup. The split into two install jobs is the only one that changes what the user saw.

No new screens: the GPU fallback switch stays hidden, so `docs/needed-screens.md` is unchanged. No new domain terms for `CONTEXT.md`.

Timing: wall 32m, active 7m, user 23m, wait 1m, blocked 0s | grill 25m, audit 5m (3 rounds) | tools 50 (8 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 140k | cost $2.56 opus-5-5 + $0.02 haiku-5-5
