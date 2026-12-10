---
type: task
blocked_by: ["012", "013"]
assets: []
claimed_by: wfm-alpha-build-master-1796896611
claimed_at: 2026-12-10T09:58:00Z
---

## Question

Build the React app shell, the window layout, theme and zoom, the start screen with its dialogs, and the About window.

## Decisions used

- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Window, Settings and theme, Help > About.
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Parts (UI), `prefs_changed`, `project_open` failure kinds.
- Design: `design-system/` (tokens, components, layout). Dark mode is a first-class mode, not an afterthought.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- App window, v0.1.0
- Start screen
- New project dialog
- Open failed dialog
- About dialog

## Tests

- Vitest browser (WebKit) component tests: the start screen lists recent Projects and shows New project and Open project; each `open failed` kind (`NotAProject`, `Damaged`, `FormatTooNew`) shows its own wording; the New project dialog refuses a blocked name with the hint and enables Create for a good one.
- Theme: with `prefs.theme = System` the page follows `prefers-color-scheme`; Light and Dark override it; a `prefs_changed` event updates a second mounted window. Zoom changes the editor text size only and survives a reload.
- Playwright (mocked IPC): start screen to New project to the empty app window shell.
- A contrast check script runs the light and dark token pairs against 4.5:1 and fails below.

## Done when

- [ ] App window layout in React with the OS title bar kept: Binder column, breadcrumb strip, editor area, status bar. Panels are empty placeholders that the next tickets fill.
- [ ] Start screen, New project dialog, Open failed dialog and the About window (a small Tauri window loading the React route `/about`, opened from Help > About Lazuli) are built from the approved designs.
- [ ] Theme and zoom wiring from the View menu through `prefs_changed`.
- [ ] **Done test:** from the start screen a user creates a Project in a temp folder, the window title shows its name, the empty shell appears in both themes, and an `open failed` dialog appears for a plain folder (Playwright with mocked IPC, plus a manual check in the built app).

From 012: the UI must call `window_project` and `launch_report` on load. Ticket 032 adds the open-failed message for a failed second launch.

From 013: listen for `menu`, `new_project_requested`, `open_failed`, `project_attached` and `action_failed`, and build About and the New Project name dialog.

## Design status

Screens mock built (light row, dark row) and published as a private artifact for approval: https://claude.ai/artifact/5oEGGRUdyW1mwmYLqKUhbS (source `.plan/maps/alpha-build/assets/015-screens-mock.html`). Open choice: start screen option A (split, recommended) or B (centred). User approved on 2026-12-10: start screen option A, other four screens as drawn. The five rows in `docs/needed-screens.md` are now `done`.

## Handoff

Branch `t3/ui-shell-and-start-015-1`, last commit `afef405` (UI source, no tests yet). Audit round count: 0 (no council run). Council: Claude seat only (single-mode); Gemini and GPT are out of quota. Tag `wfm-alpha-build-015-1796896611`. Parent is wayfinder-master: no map.md edits, no CI runs, PR targets `wayfinder/alpha-build-master`, commit decision report without asking.

Done, committed, `bun run tsc` and biome clean: `apps/desktop/src/` has `App.tsx` (MainWindow plus `/about` route, loads `windowProject`, `launchReport`, `recentProjects`; listens for menuChosen, newProjectRequested, openFailed, projectAttached, actionFailed), `hooks.ts` (`useEvent`, `usePrefs`), `prefs.ts` (`applyPrefs`: data-theme, `--lz-ms-size` = 18px x zoom), `names.ts` (blocked names), `native.ts` (folder picker via `plugin:dialog|open`), `Modal`, `NewProjectDialog`, `OpenFailedDialog` (with `ActionFailedDialog`), `StartScreen` (layout A), `ProjectWindow`, `About`, `styles.css`, `main.tsx` imports `design-system/tokens.css`. Rust: `host.rs` `show_about` opens window `about` at `WebviewUrl::App("about")`; `capabilities/default.json` adds `about` and `dialog:allow-open`. Deps installed with `bun install`; nextest copied to `.tools/bin`.

Left, in order (commit after each):
1. Vitest browser tests (`src/*.test.tsx`, mock `./bindings` with vi.mock; old `App.test.tsx` is now stale, rewrite it): start screen recent list and both buttons; each open failed kind wording; New project refuses `Part 1: Draft` with hint and enables Create for `My Novel`; theme (System follows prefers-color-scheme, Light and Dark override, prefs_changed updates second mounted App); zoom changes `--lz-ms-size` only; `blockedNameReason` table test.
2. Update `tests/e2e/app.spec.ts` (stale: expects heading Lazuli and version test id on `/`): Playwright mocked IPC via `mockTauri` for start screen, New project (mock `plugin:dialog|open`), shell, `document.title`, open failed for plain folder (`project_open` rejection needs mock support: extend `tests/e2e/mock.ts` handlers to allow `{__reject: payload}`), and `/about`. Check `tests/smoke/window.ts` still matches.
3. `scripts/contrast.ts` plus `scripts/contrast.test.ts`: parse `design-system/tokens.css` light and dark blocks, check text pairs at 4.5:1 (non-text borders and focus ring at 3:1, say so), add a gate to `scripts/ci.ts`.
4. Gates: `cargo fmt --check; cargo clippy --workspace --all-targets -- -D warnings; cargo nextest run --workspace --no-fail-fast` (export PATH=$PWD/.tools/bin:$PATH), then `LAZULI_BROWSER=chromium bun run ci`. Visually check both themes via Playwright screenshot on localhost (isolated, no desktop).
5. council-audit single-mode, up to 5 rounds; decision report `assets/015-ui-shell-and-start-report.md` (note single seat); `python3 -I ~/.claude/skills/wayfinder-runner/wf-time.py close --slug alpha-build --ticket 015 --name 'UI shell and start' --ticket-file <this file>`; delete this section, write resolution; push (no force), open PR against `wayfinder/alpha-build-master`, link it; return DONE with Decisions line.

Read first: this ticket, `src/App.tsx`, `src/NewProjectDialog.tsx`, `tests/e2e/mock.ts`, `app.spec.ts`, `scripts/ci.ts`. Keep Bash output small: the mock HTML has huge base64 lines, never print it.
