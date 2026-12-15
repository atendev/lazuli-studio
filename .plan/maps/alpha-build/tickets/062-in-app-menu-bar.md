---
type: task
blocked_by: ["061"]
assets: []
claimed_by: wfm-alpha-build-master-1797324015
claimed_at: 2026-12-15T14:23:43Z
---

## Question

Replace the native menu bar with the in-app menus that [Custom window chrome design](060-custom-window-chrome-design.md) picked: File, Edit, View and Help on the left of the title bar. Linux, and Windows later. macOS keeps the native menu bar.

## Build from

- Behaviour: "Menus" in `docs/v010-scope.md`, with the keyboard rules under the table. Look: "Menu and context menu" and "Title bar" in `design-system/components.md`. Boards: option A and the shared boards in `../assets/060-screens-mock.html`. Reasons: `docs/adr/0004-own-window-chrome.md`.
- Test results: `../assets/060-window-chrome-notes.md`. With no native menu, Alt, Alt+F and F10 reach the page.

## Scope

- Keep one menu table in `menu.rs`. The page's menu and the macOS native menu are both built from it.
- The `rust:` items (theme, zoom, Empty Trash, open, quit and the rest) need a command the page can call.
- Every shortcut works in the Project and start windows, and in focus mode.
- Cut, Copy and Paste act on the editor or field that had focus before the menu opened.
- Empty Trash asks in the in-app `Modal` instead of a native dialog, from the menu and from the Binder's context menu. It names the Project and the number of items, and focus starts on Cancel.
- With a dialog open the menus are dimmed and don't open.
- In focus mode the menus are hidden with the bar, and Alt and F10 do nothing. On leaving, focus goes back to the editor.

## What is known

- The menu is a data table in `apps/desktop/src-tauri/src/menu.rs`, built by `native_menu.rs`, with a test against the table in `docs/v010-scope.md`.
- The native menu supplies the accelerators today. Removing it means every shortcut in that table needs another handler, including in the start window.
- Cut, Copy and Paste are native menu items. They need their own implementation.
- Items marked "project" are disabled on the start screen, and Open Recent is filled at run time.
- Focus mode (ticket 025) hides the native menu. Now it hides the whole bar, and Alt and F10 do nothing there.
- `shell.rs` asks for the Empty Trash confirmation in two places, both through `Host::confirm`. Nothing else uses it.
- `docs/core-architecture.md` describes the native menu and its handlers.
- Rows 11 to 15 of `docs/release-checklist.md` and several built-app specs describe the native menu.

Skills: `blast-radius`, `tdd`.

## Done when

- [ ] Every item in the menu table works from the in-app menu and from its shortcut, with a test that fails if one is missing.
- [ ] The menus work from the keyboard as `docs/v010-scope.md` says, with the ARIA roles it names, and focus mode still hides them and returns focus to the editor on Esc.
- [ ] Empty Trash uses the in-app dialog from both places, and Cancel and Escape change nothing.
- [ ] macOS still builds the native menu from the same table.
- [ ] The "Handled by" column in `docs/v010-scope.md`, `docs/core-architecture.md`, `docs/release-checklist.md` and the built-app specs match the new menus, and CI passes.

## Handoff

Branch `t3/in-app-menu-bar-auto-mode-5` (from `c5d06a0`), base `wayfinder/alpha-build-master`, last commit is the SHA at the top of `git log` (message "fix: AZERTY accelerator match..."). Tag `wfm-alpha-build-062-1797324015-h4` (h3 is used up). Audit rounds used: 1 of 5. `bun install --frozen-lockfile` is needed in a fresh worktree.

**Done:** visual check light and dark (bar, open File menu, Open Recent submenu all fine). Local gates pass: cargo fmt, clippy, 431 Rust tests, bindings current, scripts, contrast, tsc, biome (5 style warnings only), 591 Vitest, 55 Playwright (Chromium). `cargo-nextest` is not installed, so `cargo test --workspace` stood in. wdio smoke not run. Round 1 council (claude + gemini; gpt skipped, Copilot 18 credits): claude DISAPPROVE 6, gemini DISAPPROVE 7.

**Round 1 ledger (all handled in code, seats have not re-checked):**
- claude 1 (test derived from table): fixed, new MenuBar.test.tsx tests drive every FAKE_MENU item and check shortcut-case coverage.
- claude 2 (quit/close_window/open_project untested): rebutted, `menu.rs` tests `close_window_on_the_last_window_quits...` and `open_project_picks_a_folder...` cover them; comments added.
- claude 3 (Trash count top-level only): rebutted, core `trash_empty` also counts top-level nodes.
- claude 4 (refresh_menu panics on Linux): rebutted, `host.rs:324` uses `try_state`.
- claude 5 minor: declined (Rust covers it).
- gemini 1 (AZERTY Ctrl+A = quit): fixed in `menuModel.ts` + test.
- gemini 2 (no Playwright test of the bar): fixed, `tests/e2e/menuBar.spec.ts`.
- gemini 3, 5 minor: fixed (submenu click, ArrowUp). gemini 4 minor: declined (Alt focus then mouse Cut, rare).

**Left, in order:**
1. Council round 2 on both seats (dissenters). Delta patch since round 1: `/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-c4d44387-05ce615da26384a3/202d1c17-4ae6-4cab-92dc-831575842b76/scratchpad/062-diff-r2.patch` (may be gone; rebuild with `git diff c5d06a0..HEAD -- . ':!.plan'`). Full round 1 diff: `git diff wayfinder/alpha-build-master...HEAD`.
2. Fix problems, up to round 5.
3. Decision report to `.plan/maps/alpha-build/assets/062-in-app-menu-bar-report.md` (no unslop). Commit `[skip ci]`, no Co-Authored-By.
4. Push, PR to `wayfinder/alpha-build-master`, link it. Timing close, resolution and Decisions line in this ticket (delete this section), commit, return DONE.

Read first: `apps/desktop/src/MenuBar.tsx`, `menuModel.ts`, `tests/e2e/menuBar.spec.ts`.
