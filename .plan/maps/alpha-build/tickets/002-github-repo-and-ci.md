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

- [ ] **Ask the user before** `gh repo create --private`. The repo has no remote today, and planning commits stay local until then. Push `main`, never force.
- [ ] `.github/workflows/ci.yml`: every push runs `bun run ci` on `ubuntu-22.04` with `oven-sh/setup-bun` pinned and Xvfb plus WebKitWebDriver installed.
- [ ] Surfaced by 001: the Linux job installs Playwright WebKit system libs (`bunx playwright install-deps webkit`), `xvfb`, `webkit2gtk-driver`, `tauri-driver` and cargo-nextest (`taiki-e/install-action`). First check whether Playwright WebKit runs on `ubuntu-22.04` (001 saw libicu74 missing, which is the 24.04 set); if not, move the job to `ubuntu-24.04`. The WebKit gates and the tauri-driver smoke suite have never run, so a red first run there is expected work for this ticket, not a surprise.
- [ ] On pushes to `main` only, `cargo nextest run -p lazuli-core -p lazuli-cli` runs on `windows-latest` and `macos-latest`.
- [ ] macOS minutes count 10x on a private repo. After two main pushes, read the minutes used and tell the user whether main pushes alone stay inside the free quota. If not, stop and raise it.
- [ ] No coverage gate and no pre-commit hook.
- [ ] **Done test:** the first push to `main` shows a green Linux job and green Windows and macOS core jobs on GitHub.

## Notes

Needs the user's GitHub login: use `request_secret` or `gh auth status`, never ask in chat.

The testing and release decision says the first build ticket creates the repo. Ticket 001 only scaffolds the workspace on disk and needs no remote, so this is the first ticket that does. Planning and build commits stay local until now.
