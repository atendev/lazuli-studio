---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797214790
claimed_at: 2026-12-14T02:19:50Z
---

## Question

New project opens a native folder picker before the New project dialog. Open the dialog first, with the location already set to the user's home folder. The writer names the Project and changes the location only if they want to.

Asked by the user on 2026-12-13, after the release checklist. Must land before v0.1.0.

## What is known

- Start screen: `pickForNew` in `apps/desktop/src/App.tsx` calls `chooseFolder`, then opens the dialog.
- Menu and Ctrl+Alt+N: `Handler::NewProject` in `apps/desktop/src-tauri/src/shell.rs` calls `pick_folder`, then emits `NewProjectRequested { parent_dir }`.
- `NewProjectDialog.tsx` already has Name, Location with a Choose… button, and a preview of the path. Its design (ticket 015) does not change.

## Done when

- [ ] The start screen button, File > New Project and Ctrl+Alt+N all open the dialog with no picker first, and Location shows the home folder.
- [ ] Choose… still changes the location, and Create makes the Project there.
- [ ] The Vitest, Playwright, shell and built-app tests that expected a picker first are updated and pass.

## Handoff

Branch `t3/new-project-dialog-auto-mode`, code at `31cd452`. Not pushed, no PR.

Done: implementation and tests. Start button uses `homeFolder()` (`native.ts`), menu uses `WindowHost::home_dir`; both fall back to the picker if there is no home. Event keeps `parentDir`. Docs updated. New smoke test in `startwindow.spec.ts`.

Verified: Vitest 525 and Playwright 46 (both `LAZULI_BROWSER=chromium`), `cargo test` 422, script tests 28, tsc, Biome, fmt, clippy clean. Built app on virtual KWin: button, Ctrl+Alt+N and File > New Project each open the dialog with Location = `$HOME`, no picker. Smoke suite not run (no `tauri-driver`/`WebKitWebDriver` here); CI only.

Left, in order:
1. Council audit, round 1 (none dispatched yet; 0 of 5 used, no open problems).
2. Decision report `assets/058-new-project-dialog-first-report.md`; commit.
3. Timing close, `## Answer`, commit, push, PR against `wayfinder/alpha-build-master`, link it. Never merge, never start CI (check `ci.yml` triggers; use `[skip ci]`).

Notes: new worktree needs `bun install`, then `git checkout bun.lock`. Get Chromium with `PLAYWRIGHT_BROWSERS_PATH=<scratchpad>/pw bunx playwright install chromium` from `apps/desktop`. No co-author trailer. Consider whether `docs/release-checklist.md` step 4 should mention Choose….

Read first: `git diff 8dba93a 31cd452`.
