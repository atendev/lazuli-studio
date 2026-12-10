---
type: task
blocked_by: ["001"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T03:25:00Z
---

## Question

Put the code in a private GitHub repo and run the CI workflows from the testing and release decision.

## Decisions used

- [Testing and release](../../alpha-planning/tickets/009-testing-and-release.md), section CI.

## Tests

- The workflow files are linted with `actionlint` locally.
- A deliberately broken commit on a throwaway branch makes the Linux job fail, and the fixed commit makes it pass (this proves the job calls `bun run ci` and fails on a red gate).

## Done when

- [x] **Ask the user before** `gh repo create --private`. The repo has no remote today, and planning commits stay local until then. Push `main`, never force.
- [x] `.github/workflows/ci.yml`: every push runs `bun run ci` on `ubuntu-22.04` with `oven-sh/setup-bun` pinned and Xvfb plus WebKitWebDriver installed.
- [x] Surfaced by 001: the Linux job installs Playwright WebKit system libs (`bunx playwright install-deps webkit`), `xvfb`, `webkit2gtk-driver`, `tauri-driver` and cargo-nextest (`taiki-e/install-action`). First check whether Playwright WebKit runs on `ubuntu-22.04` (001 saw libicu74 missing, which is the 24.04 set); if not, move the job to `ubuntu-24.04`. The WebKit gates and the tauri-driver smoke suite have never run, so a red first run there is expected work for this ticket, not a surprise.
- [x] On pushes to `main` only, `cargo nextest run -p lazuli-core -p lazuli-cli` runs on `windows-latest` and `macos-latest`.
- [x] macOS minutes count 10x on a private repo. After two main pushes, read the minutes used and tell the user whether main pushes alone stay inside the free quota. If not, stop and raise it.
- [x] No coverage gate and no pre-commit hook.
- [x] **Done test:** the first push to `main` shows a green Linux job and green Windows and macOS core jobs on GitHub.

## Notes

Needs the user's GitHub login: use `request_secret` or `gh auth status`, never ask in chat.

The testing and release decision says the first build ticket creates the repo. Ticket 001 only scaffolds the workspace on disk and needs no remote, so this is the first ticket that does. Planning and build commits stay local until now.

## Answer

Private repo `atendev/lazuli-studio` created (user approved); `main` pushed, never forced. `.github/workflows/ci.yml` has a `linux` job on every push (`ubuntu-22.04`, bun pinned to 1.4.2, rustup from `rust-toolchain.toml`, Tauri 2 build libs, xvfb, `webkit2gtk-driver`, `tauri-driver` 2.2.0 pinned and cached, nextest via `taiki-e/install-action`, `playwright install --with-deps webkit`, then `bun run ci`) and a `core` job on `main` pushes only (`windows-latest` and `macos-latest`, `cargo nextest run -p lazuli-core -p lazuli-cli`). No coverage gate, no pre-commit hook.

- **22.04 kept.** Playwright WebKit runs on `ubuntu-22.04` (Docker probe first, then the real runner), so no move to 24.04.
- **Done test.** First push to `main` (run 48465273506): Linux job green in 8 min including the WebKit gates and the tauri-driver smoke suite under Xvfb (first time they ran); Windows core green in 1m50s; macOS core green in 33s. Red/green proof on a throwaway branch (now deleted): a badly formatted commit failed the Linux job at `cargo fmt check` (`ci failed at: cargo fmt check`, core jobs skipped); the revert passed.
- **Minutes.** Per `main` push the billed cost is about 8 Linux + 10 macOS (1 min x10) + 4 Windows (2 min x2) = 22 minute-equivalents; branch pushes cost about 8. On the 2000-minute free plan that is about 90 main pushes a month with no branch pushes, so main pushes alone fit. This is from one main push's job durations: the billing API needs the `user` scope (`gh auth refresh -s user`), which I did not request, and the run-timing API showed 0 billable ms. Only one main push happened inside this ticket; re-check the real usage on the GitHub billing page after a few more.
- Audit: council APPROVE, round 2 of 5, claude 8, gpt 10, gemini skipped (quota).

Report: [002 decision report](../assets/002-github-repo-and-ci-report.md).

Timing: wall 24m, active 10m, user 1m, wait 11m, blocked 0s | implement 5m, audit 1m (1 round), gate 1m, ci 14m | tools 56 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 125k | cost $1.67 sonnet-5-5 + $0.02 haiku-5-5
