# 058 New project dialog first: decision report

Auto mode, task ticket. No grilling: the ticket left no open design question, and the dialog design from ticket 015 does not change.

## Decisions

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| Where does the home folder come from? | A new Rust command; Tauri's path API in the UI and `home_dir` in the shell | The second. The start screen calls `homeFolder()` (`native.ts`, `homeDir()`), the menu calls `WindowHost::home_dir`. `core:default` already allows the path call, so no capability or `bindings.ts` change. | implementer |
| What if the OS names no home folder? | Empty Location; an error; the old folder picker | The old picker, on both paths. Cancelling it opens no dialog. Both cases have tests. | implementer |
| Change the `new_project_requested` event? | New field name; keep `parentDir` | Keep `parentDir`. It is now the starting location. | implementer |
| How do the smoke specs set a test location? | Drive Choose… (a native picker WebDriver cannot reach); emit the menu item's event | Keep emitting the event. Comments say so. One new smoke test clicks the real button and checks Location equals the home folder. | implementer |
| Does `docs/release-checklist.md` step 4 need to change? | Leave it; say where the Project lands | Changed. It now says Location starts at home and to use Choose… for a scratch folder. | main thread |
| How should the architecture doc describe `parentDir`? | "the home folder"; home folder or the fallback pick | The second. The first was wrong for the no-home case. | claude seat, round 1 |
| Run the built-app smoke specs locally, or leave them to CI? | Leave to CI; fetch the drivers into the scratchpad and run | Run. `tauri-driver` 2.2.0 and `WebKitWebDriver` (from `webkitgtk-6.0` 2.54.2, same version as the installed `webkit2gtk-4.1`) went into the session scratchpad, nothing was installed. Virtual KWin, socket `wl-lz058`, its own `HOME`. | main thread, after both seats raised it |

## Verification

- Vitest browser: 525 passed, 42 files (Chromium).
- Playwright, mocked IPC: 46 passed (Chromium).
- `cargo test --workspace`: 422 passed, 0 failed. `cargo nextest` is not installed here.
- Script tests: 28 passed. tsc, Biome, token contrast, `cargo fmt --check`, clippy `-D warnings`: clean.
- Smoke, built debug app: `startwindow.spec.ts` 6, `project.spec.ts` 4, `binder.spec.ts` 7, all passed.
- Built app by hand on a virtual KWin (first thread, code unchanged since): the start screen button, Ctrl+Alt+N and File > New Project each open the dialog with Location = `$HOME`, no picker.

## Audit

APPROVE after 4 rounds. Two seats: claude (haiku) 8, gemini (gemini-4-neon) 9. GPT skipped by auto mode: 18 Copilot credits left, under the 20 floor.

- Round 1: claude DISAPPROVE 7 (smoke specs never run, blocking; docs wording), gemini APPROVE 8 (smoke specs never run). Both fixed.
- Round 2: claude DISAPPROVE 7. The brief left out the unit, Playwright and Rust results. Rebutted with the logs.
- Round 3: claude APPROVE 8.
- Round 4: gemini re-check of the docs hunk, APPROVE 9, no problems.

## Declined minor problems

- Vitest and Playwright ran on Chromium only. Playwright WebKit cannot run on this machine; CI runs WebKit on the merged batch.
- No single named test covers all three entry points. The button is covered by `App.test.tsx` and the new smoke test, the menu item and its accelerator share one handler covered by `menu.rs`, and all three were checked in the built app.

## Not verified

- Choose… in the built app (native picker). Vitest and mocked Playwright cover it.
- The other smoke specs. The diff does not touch them.
- Anything on WebKit under Vitest or Playwright, and Windows or macOS.

## Noticed, not changed

The debug app exports `bindings.ts` to `../src/bindings.ts` relative to its working directory (`apps/desktop/src-tauri/src/lib.rs:116`). Running the smoke suite from `apps/desktop` writes a stray `apps/src/bindings.ts`. It was there before this ticket. The stray file from this run was removed.
