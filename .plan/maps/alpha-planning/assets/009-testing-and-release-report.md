# 009 Testing and release: decision report

Grilling ticket, resolved 2026-12-09. The user answered every decision in this thread through AskUserQuestion, three rounds plus a confirmation of the full summary. The main thread wrote the questions and recommendations, and gathered the facts behind them from the Tauri platform research (006), the editor prototype report (002) and local tool checks. The user took the recommended option every time except Q9.

## Facts gathered before asking

- The repo has no git remote. `gh` is logged in with `repo` and `workflow` scopes.
- This machine has webkit2gtk-4.1 2.54.2 but no `WebKitWebDriver` binary, and neither `xvfb-run` nor `tauri-driver` is installed.
- 006: build Linux packages on Ubuntu 22.04 for the glibc floor. Tauri issue #6200 reports laggy scrolling in AppImage builds only. The official CI uses tauri-action, and bun needs `oven-sh/setup-bun`. Linux GPU problems call for a hidden renderer fallback.
- 002: IME and spellcheck cannot be tested headless, and wry disables IME preedit on Linux.
- General tooling knowledge, not newly researched: tauri-driver supports Linux and Windows, not macOS. Playwright cannot drive a WebKitGTK webview.

## Decisions

| # | Question | Options | Choice | Made by |
| --- | --- | --- | --- | --- |
| Q1 | Where do code and CI live? | GitHub private; GitHub public; Codeberg/Forgejo; local only | GitHub private, with Windows and macOS core jobs on `main` only to keep macOS minutes (10x on private repos) in the free quota | User (recommended) |
| Q2 | Core test layers | Full set; unit + integration only; full minus proptest | Full set: unit, temp-folder integration, proptest invariants, insta snapshots, assert_cmd | User (recommended) |
| Q3 | Fixture policy | Shared root `fixtures/`; per-crate; generated only | Shared `fixtures/`: hand-written projects and Obsidian goldens, big chapter generated, no real manuscripts, copy to temp before use | User (recommended) |
| Q4 | UI component test tool | Vitest browser on WebKit; Vitest + jsdom; split | Vitest browser mode on Playwright WebKit | User (recommended) |
| Q5 | End-to-end tests | Mocked Playwright + tauri-driver smoke + manual list; tauri-driver only; mocked only; manual only | All three layers | User (recommended) |
| Q6 | Versioning | One version with `-alpha.N`; one version, no pre-releases; per-crate | One version set by a bump script, `0.1.0-alpha.N` test tags, then `v0.1.0`, 0.1.x fixes, 0.2.0 importer | User (recommended) |
| Q7 | Changelog | Hand-written Keep a Changelog; git-cliff; release notes only | Hand-written, Unreleased section, updated in the same commit | User (recommended) |
| Q8 | Linux packages | AppImage + .deb; + AUR; AppImage only; + .rpm | AppImage + .deb, x86_64, built on ubuntu-22.04 | User (recommended) |
| Q9 | Where users download v0.1.0 | Releases with the repo public at 0.1.0; separate public releases repo; private only | **Private only.** v0.1.0 goes to the user and invited collaborators. Opening the repo is a later decision | User (not the recommended option) |
| Q10 | Who builds releases | CI on `v*` tag into a draft; local build; CI auto-publish | CI on a `v*` tag, draft release with SHA256SUMS, published by hand | User (recommended) |
| Q11 | CI gates per push | Linux all + 3-OS core on main; plus a pre-commit hook; 3-OS on every push | Linux full set on every push through one `bun run ci` script; 3-OS core on main; no coverage gate, no hook | User (recommended) |
| Q12 | What "v0.1.0 is done" means | Full 8-item list; full + one week of use; lighter | Full 8-item list | User (recommended) |
| Q13 | When the GitHub repo is created | First alpha-build ticket; now; user creates it | First alpha-build ticket, which asks before creating it | User (recommended) |
| Q14 | Clean-install check on Ubuntu 22.04 | CI job on the tag; user's VM; both | CI installs the packages on fresh runners and runs the smoke suite (split into two jobs, one per package, in audit round 1) | User (recommended) |
| Q15 | Test-first rule | Core TDD, UI with change; TDD everywhere; tests with change only | Core red-green TDD; UI tests in the same commit | User (recommended) |
| Q16 | Local smoke tests without Xvfb/WebKitWebDriver | CI-only, optional local; required locally; container | Skipped locally with a notice, always run in CI; an optional wizard.sh installs the packages | User (recommended) |

The confirmation was the AskUserQuestion "Does the testing-and-release summary I just posted match what you decided? If yes, I'll write it into the ticket and send it to the council audit." The user's answer was "Yes, write it up". The posted summary listed every choice below.

Defaults the main thread set without asking, stated in that summary: Rust pinned in `rust-toolchain.toml`, bun pinned in CI, the manual checklist at `docs/release-checklist.md`, and Obsidian goldens recaptured by hand only when Obsidian's behaviour changes. Implementation details the main thread added later. The user did not see these. None changes a choice; each makes one workable:

- While writing the Answer: the kill-mid-save test runs the CLI in a save loop and kills it with `Child::kill`, and the bump script refuses to run when versions disagree.
- From the gemini seat in audit round 1: `cargo nextest run` (the subcommand was missing); a separate step computes `SHA256SUMS`, because tauri-action does not; the IPC mock is injected into the page (`mockIPC` through a test entry or `page.addInitScript`); with `CI=true` a missing Xvfb or WebKitWebDriver fails the run instead of skipping it; the install check is split into two jobs on separate fresh runners, one for the .deb and one for the AppImage (the user's Q14 choice described one job, so this is a change from what they saw); and the AppImage job installs `libfuse2` or sets `APPIMAGE_EXTRACT_AND_RUN=1`.

## Effects on other tickets

- The alpha-build map (ticket 010) needs a first ticket that creates the private repo, the CI workflow, `bun run ci`, `rust-toolchain.toml`, `fixtures/` and the optional local-E2E wizard. It also needs a release ticket with the tag workflow, the install-check job, the bump script, `CHANGELOG.md` and `docs/release-checklist.md`.
- No new screens and no new glossary terms.

## Audit

Council audit, auto mode (full: all three seats had quota). Approved in round 3: claude (haiku) 8, gemini (gemini-4-neon) 8, gpt (gpt-6.1-sol) 8.

- Round 1. gpt APPROVE 10. gemini APPROVE 8 with five minors, all fixed: `nextest run`, a separate SHA256SUMS step, mockIPC injected into the page, no skipping under `CI=true`, and two install jobs with AppImage FUSE setup. claude DISAPPROVE 6. Fixed: the report did not exist yet (written after the seat read the diff); the macOS quota claim was unsupported; SIGKILL is not cross-platform. Rebutted with the option texts the user picked: the tools named in the Answer (nextest, Biome, SHA256SUMS, the kill test) came from those texts, and the Excluded items were options offered and not chosen. Main-thread additions are now labelled.
- Round 2 (claude only). APPROVE 8. Two minors fixed: the main-thread details list is complete, and the user's confirmation is quoted.
- Round 3 (all three). All APPROVE 8. gemini: done-list item 5 still described one install job (fixed). gpt: this section was a placeholder (fixed). claude: the temp-file rule is not listed as a main-thread addition. **Declined:** it already sits inside the Answer's paragraph labelled "Main-thread detail".
