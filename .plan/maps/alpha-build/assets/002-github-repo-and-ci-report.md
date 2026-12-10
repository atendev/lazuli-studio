# 002 GitHub repo and CI: decision report (part 1, workflow prepared)

Branch `t3/github-repo-and-ci`. Council: two seats (claude haiku, gpt-6.1-sol); gemini skipped, weekly quota used up. The repo is not created and nothing is pushed yet; that waits for the user's answer.

## Decisions

1. **Runner image.** Question: does Playwright WebKit run on `ubuntu-22.04`, or does the job move to 24.04? Options: 22.04 (the CI decision) or 24.04. Choice: keep 22.04. Evidence: in an `ubuntu:22.04` Docker container, `bunx playwright install --with-deps webkit`, then `CI=true bun run test:browser` and `bun run test:e2e`, both passed on WebKit. By: implementer.
2. **One workflow, two jobs.** `linux` runs on every push (and `workflow_dispatch`); `core` runs only when `github.event_name == 'push' && github.ref == 'refs/heads/main'`, as a matrix of `windows-latest` and `macos-latest` with `fail-fast: false`. By: implementer.
3. **Linux job steps.** setup-bun pinned to `1.4.2` (the local version), rustup installs the pin from `rust-toolchain.toml`, apt installs `xvfb`, `webkit2gtk-driver`, the Tauri 2 build libs (`libwebkit2gtk-4.1-dev` and friends), `rust-cache`, nextest via `taiki-e/install-action`, `tauri-driver` via `cargo install --version 2.2.0 --locked` behind an `actions/cache` entry, `bun install --frozen-lockfile`, `bunx playwright install --with-deps webkit`, then `bun run ci`. By: implementer.
4. **tauri-driver version.** crates.io lists 2.2.0 as the newest stable (3.0.0-alpha.1 exists). Pinned to 2.2.0 after the council's round 1. By: implementer.
5. **Concurrency and permissions.** `cancel-in-progress` per ref, `permissions: contents: read`. By: implementer.
6. **Not added.** No coverage gate, no pre-commit hook, no Windows/macOS smoke or WebKit run (per the CI decision). By: implementer.
7. **Local lint.** `actionlint` v1.7.12 downloaded into the gitignored `.tools/bin`; it passes on `ci.yml`. By: implementer.
8. **Council seats.** `get_usage`: gemini weekly 0 remaining, copilot 25 credits left; seated claude and gpt. By: main thread.

## Audit

COUNCIL APPROVE, round 2 of 5, two seats. Final: claude 8, gpt 10, gemini skipped.

| Round | claude | gpt | What changed |
| --- | --- | --- | --- |
| 1 | APPROVE 8 (5 minor) | APPROVE 10 | Fixed: `rustup show active-toolchain \|\| ...` never fell back, now `rustup toolchain install`; `tauri-driver` pinned to 2.2.0 and the cache key carries the version. |
| 2 | APPROVE 8 (first reply was APPROVE 7, a self-contradiction; retried once, not a round) | APPROVE 10 | Confirming round after the fixes. |

Minor problems declined: 2 (floating action major tags `@v4`/`@v2` instead of commit SHAs: the ticket pins bun, which is done; the `ubuntu-22.04` availability worry: the CI decision names it). Rebutted: 1 (the full `bun run ci` was not run in the container: the first GitHub run does exactly that and is the ticket's Done test).

## Still to do (needs the user)

- `gh repo create --private` and the first push of `main` need the user's approval. Then: a real green run on `main` (Linux, Windows core, macOS core), the throwaway-branch red/green test, and the macOS minutes check after two main pushes.
- Expect a red first Linux run to need fixes (WebKit gates and the tauri-driver smoke suite have never run on a full Ubuntu image).
