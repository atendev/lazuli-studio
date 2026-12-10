# Ticket 015 decision report: UI shell and start

Audit: single-mode (claude seat, haiku). Gemini and GPT skipped because both are out of quota, so there was no cross-check. Round 1 DISAPPROVE 6, round 2 APPROVE 8. Minor problems declined: none (every problem was fixed or rebutted with evidence).
Gate used: the runner's gates with the master's overrides (no user question at the commit gate, no CI run, no map.md edit). The repo's own gate list is `bun run ci`, run locally with `LAZULI_BROWSER=chromium` because Playwright WebKit does not run on this Arch host.

## Decisions

| # | Question | Options | Choice | Who |
|---|---|---|---|---|
| 1 | Start screen layout | A split (actions on the sidebar-toned left, recent Projects on the right); B centred | A. The other four screens as drawn | user, 2026-12-10, from the screens mock |
| 2 | One React app or several | one app per window; one app with a route | One `App`. `/about` shows `About`, everything else shows the main window. `isAboutRoute` also accepts `#/about` | implementer |
| 3 | About window | in-page dialog; small Tauri window | A 360 by 330 window labelled `about`, URL `about`, not resizable. A second Help > About focuses the open one. Tauri 2.13 falls back to `index.html` for the path (`manager/mod.rs:434`) | implementer |
| 4 | Where theme and zoom live | CSS only; JS `applyPrefs` | `applyPrefs` sets `data-theme` (System removes it so `prefers-color-scheme` decides) and `--lz-ms-size` = 18px x zoom. It runs on load from `prefs_get` and on every `prefs_changed`, so every mounted window follows. Zoom touches the editor size variable only | implementer |
| 5 | Folder picker | custom; native | Native, through `plugin:dialog|open`, with the `dialog:allow-open` capability. The About window is added to the capability window list | implementer |
| 6 | Blocked names in the New project dialog | ask the core only; check in the UI too | Check in the UI (`names.ts`, the rules for a Project folder in `docs/project-format.md`) so Create stays disabled with the hint, and still show the core's `NameTaken`, `NameBlocked` and `Io` answers when `project_create` rejects | implementer |
| 7 | Open failed wording | one message; one per kind | One title and sentence for each of `NotAProject`, `Damaged`, `FormatTooNew`, plus `Io` and a fallback. The dialog names the folder and has one OK | implementer |
| 8 | Failures that arrive together | show all; queue | A queue, shown one at a time. Launch report entries, `open_failed` events and failed opens from the UI all go into it | implementer |
| 9 | Window title | native only; also the page | The Rust shell sets the OS title (ticket 012: `update_window`, `create_window`, tested in `tests/shell.rs`). The page also mirrors the Project name in `document.title` | implementer |
| 10 | Test seam for the IPC | mock `@tauri-apps/api`; mock `./bindings` | Vitest mocks `./bindings` and `./native` with one shared `fakeBindings.ts` that also delivers events to every mounted listener, so a test can mount two windows. Playwright uses `mockIPC` and the mock can now reject a command (`{ __reject }`) | implementer |
| 11 | System theme under test | Vitest; Playwright | Playwright, with `page.emulateMedia({ colorScheme })`, because the WebKit gate cannot emulate the media query from Vitest. Vitest covers the attribute logic and the Light and Dark override colours | implementer |
| 12 | Contrast script | text only; text plus non-text | `scripts/contrast.ts` parses the light and dark blocks of `tokens.css`, follows `var()` chains, checks 52 text pairs at 4.5:1 and the control border, focus ring and accent at 3:1 (26 pairs), and fails when a token is undefined or translucent. It also fails if the dark media query and the dark attribute block differ. Hairline dividers and translucent washes are not checked. It runs as a gate in `scripts/ci.ts` | implementer |
| 13 | Done test | manual app run; Playwright only | Playwright with mocked IPC covers create, title, both themes and the open failed dialog. The manual check in the built app was not run: this host has no `xvfb-run`, `WebKitWebDriver` or `tauri-driver`, so the smoke suite skipped. Light and dark screenshots on localhost were checked by eye | implementer |

## Done test result

`bun run ci` passed locally: cargo fmt, clippy, nextest 357, scripts tests 12, tsc, Biome, Vitest browser 49 (Chromium), Playwright 8 (Chromium). The tauri-driver smoke suite was skipped for the missing tools. The master's CI run on the merged batch is the WebKit check.

## Audit ledger

| Round | Seat | Verdict | Problems |
|---|---|---|---|
| 1 | claude | DISAPPROVE 6 | 1 blocking: the window title is only set through `document.title`, so the OS title may not follow the Project name. Rebutted: the Rust shell sets the OS title (`shell.rs:269`, `shell.rs:286`, `host.rs` `set_title`, tested in `tests/shell.rs:161`, ticket 012), and the page mirrors it. 2 minor: `/about` may not be served by a production build. Rebutted: Tauri 2.13 `manager/mod.rs:434` falls back to `index.html`. 3 minor: the Help > About call site is not in the diff. Rebutted: `menu.rs:256` and `shell.rs:606` (ticket 013). 4 minor: the folder-picker-cancel test read the DOM before the picker settled. Fixed: it waits for the picker call first. 5 minor: the Hide Binder test only covered hiding. Fixed: it also shows the Binder again |
| 2 | claude | APPROVE 8 | none |

One seat only, so there was no second opinion on the rebuttals. The round 2 reply dropped all five problems.

## Left for later

- Manual check of About and the start window in the built app, once the smoke tools exist.
- The Hide Binder menu action only toggles the Binder column. Panel contents are the next tickets.
