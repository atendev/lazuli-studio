# 001 Workspace scaffold: decision report

Branch `t3/alpha-build-001-scaffold-r2` (from `ca29570`). Council: two seats (claude, gpt); gemini skipped, weekly quota used up.

## Decisions

1. **Scaffold method.** Question: how to create the Tauri 2 app. Options: `create-tauri-app` output, or hand-wired from the prototype. Choice: hand-wired Cargo workspace plus `apps/desktop` with bun, prototype as reference only. By: implementer.
2. **Pins.** tauri-specta `=2.0.0-rc.30`, specta `=2.0.0-rc.29`, specta-typescript `=0.0.16`, Rust 1.98.0 in `rust-toolchain.toml`, exact JS versions in `package.json`. By: implementer, per the Tauri research ticket.
3. **Typed IPC proof.** One `app_version` command with generated `apps/desktop/src/bindings.ts`, so the typed path is exercised in every layer. By: implementer.
4. **`bun run ci` shape.** One script, `scripts/ci.ts`, runs gates in the ticket's order and adds a `scripts tests` gate for `bump-version`. By: implementer.
5. **Smoke gate.** wdio 9.33.1 with `tauri-driver` on port 4444, capability `tauri:options.application`. Skips with a notice when `xvfb-run`, `WebKitWebDriver` or `tauri-driver` is missing; fails when `CI=true`. By: implementer.
6. **Smoke binary needs a built front end.** Found in this round: `cargo build` embeds `apps/desktop/dist`, and `build.rs` creates it empty, so a clean checkout would give an empty document title. Choice: `ci.ts` runs `bun run build` in `apps/desktop` before the smoke binary build (commit `b03d3c7`). Checked by launching the built binary on an isolated virtual KWin: it shows "Lazuli / Version 0.0.0" from the embedded dist. By: implementer.
7. **WebKit gap on the Arch dev host.** Playwright WebKit needs Ubuntu libraries (libicu74, libxml2.so.2, libjxl 0.8, libbacktrace) and cannot run here. Choice: `LAZULI_BROWSER=chromium` switches Vitest and Playwright to chromium for local runs; WebKit stays the default and the gate. Plain `bun run ci` stops at the Vitest WebKit gate on this host. By: implementer, accepted by the council.
8. **nextest.** Installed from get.nexte.st into the gitignored `.tools/bin`, which `ci.ts` puts first on PATH. CI install steps go to ticket 002. By: implementer.
9. **`custom-protocol` default feature.** `apps/desktop/src-tauri` enables it by default so a plain `cargo build` embeds the front end; `tauri dev` still loaded the dev server on the virtual display. By: implementer.
10. **Council seats.** Quota check: gemini weekly used up, copilot credits 27. Seated claude (haiku) and gpt-6.1-sol. By: main thread.

## Done test, honestly

- Passed here: `LAZULI_BROWSER=chromium bun run ci` exits 0. fmt, clippy `-D warnings`, nextest (5 passed), bun script tests, tsc, Biome, Vitest browser (chromium, 1 passed), Playwright with `mockIPC` (chromium, 1 passed). Smoke suite SKIPPED with notice (no xvfb-run, WebKitWebDriver, tauri-driver).
- Passed here: the built debug binary opens a window and renders from the embedded dist on a virtual KWin (`--virtual`, own D-Bus session, own `XDG_*`); `tauri dev` was verified the same way by the previous thread.
- **Not run here, run first on Ubuntu CI:** the Vitest WebKit gate, the Playwright WebKit gate, and the tauri-driver smoke suite. The done test says `bun run ci` exits 0 on Linux; on this Arch host it exits 0 only with `LAZULI_BROWSER=chromium` and with the smoke skip. The master's CI on the merged batch, with ticket 002's install steps, is the first real WebKit and smoke run.

## Audit

COUNCIL APPROVE, round 3 of 5, two seats (gemini skipped: weekly quota used up). Final: claude 9, gpt 9.

| Round | claude | gpt | What changed |
| --- | --- | --- | --- |
| 1 | DISAPPROVE 7 (1 blocking, 3 minor) | APPROVE 9 | Blocking: tauri-driver started with no readiness wait. |
| 2 | DISAPPROVE 7 (3 minor) | APPROVE 9 | Fixed: readiness wait on port 4444, `browserName: "wry"` dropped to match the Tauri 2 WebdriverIO example, Cargo.lock bump. |
| 3 | APPROVE 9 | APPROVE 9 | Fixed: lock rewrite limited to source-less `lazuli-*` members with a lookalike test; refuse to start if 4444 is already taken. |

Decisions from the audit:

11. **tauri-driver readiness** (claude, blocking): `onPrepare` polls 127.0.0.1:4444 for 20 s, exits on driver error or early exit, refuses to start if something already listens. Fixed. By: council claude, implemented by implementer.
12. **`browserName`**: dropped to match Tauri's own wdio example, which only sets `tauri:options.application`. Checked against tauri-docs `webdriverio.mdx`. By: implementer.
13. **Cargo.lock after bump** (claude, minor): `bump-version` now moves the workspace members' lock versions (entries named `lazuli-*` with no `source` line); test covers a registry lookalike. A no-op bump on the real repo leaves the lock unchanged. Fixed.
14. **Bindings test writes `src/bindings.ts`** (claude, minor): rebutted. The output is deterministic, `git status` stayed clean after full runs, and a real command change shows in `git diff` as intended drift detection.
15. **Literal done test needs the chromium override on Arch** (claude, minor): rebutted as the disclosed environmental gap. WebKit stays the default gate; Ubuntu CI is the first real run.
16. **Smoke wiring unexecuted** (claude, minor): rebutted as the same gap. Wiring follows the Tauri example, the app binary was launched on a virtual display, and tauri-driver itself cannot run here (no WebKitWebDriver).

Minor problems declined: 0. Minor problems rebutted: 3 (14, 15, 16).

## For ticket 002 (CI)

- The ci.yml must install what this host lacks: Playwright WebKit system libs (`bunx playwright install-deps webkit`), `xvfb`, `webkit2gtk-driver`, `tauri-driver` (`cargo install --locked`), and nextest (`taiki-e/install-action`). `scripts/ci.ts` only puts `.tools/bin` on PATH for local nextest; it does not install it.
- Ticket 002 names `ubuntu-22.04`. The Playwright WebKit libraries that failed here are the Ubuntu 24.04 set (libicu74). Check that Playwright 1.65.2 WebKit runs on 22.04 or move the runner to `ubuntu-24.04`. Tauri 2 needs `libwebkit2gtk-4.1-dev` and friends to build.
