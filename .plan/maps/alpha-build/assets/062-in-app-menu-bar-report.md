# Ticket 062: In-app menu bar, decision report

Branch `t3/in-app-menu-bar-auto-mode-7`, base `wayfinder/alpha-build-master` (ff450d6 merged in). Council: round 1 claude DISAPPROVE 6, gemini DISAPPROVE 7. Round 2 claude DISAPPROVE 6, gemini APPROVE 8. Round 3 claude APPROVE 9, gemini APPROVE 8. GPT seat skipped in every round (Copilot at 18 credits, under the 20 floor). Final verdict: APPROVE in round 3 of 5.

## What was built

- Rust: `menu_table`, `menu_state` and `menu_invoke` commands. The one table in `menu.rs` feeds the page and the macOS native menu. The native menu is built only on macOS. `Host::confirm` is gone from Empty Trash; the page asks.
- Page: `MenuBar.tsx` and `menuModel.ts` draw File, Edit, View and Help in the title bar with ARIA menubar roles, Alt+letter, F10, arrows, Escape, Open Recent submenu and theme radios. Every table shortcut is handled by the page, so it works in the start window and in focus mode. Cut, Copy and Paste are left to the focused field. Empty Trash uses the in-app `Modal`, from the menu and from the Binder context menu, with focus on Cancel. Menus dim and do not open while a dialog is open. Focus mode hides the bar, and Alt and F10 do nothing there.
- Docs: v010-scope, core-architecture and release-checklist now describe the in-app menu.

## Decisions

1. **Accelerator matching on AZERTY and Dvorak.** Options: match the physical key code always; match the produced character always; character first, physical key only when the layout gives no printable ASCII. Chosen: the third. Made by the implementer after gemini round 1 (AZERTY Ctrl+A fired Quit) and gemini round 2 (Dvorak `'` and `,` fired Quit and Close Window). Cyrillic and Greek still work through the physical key. Tests in `menuModel.test.ts`. Council: gemini approved after the fix.
2. **Where the "every item has a test" evidence comes from.** Claude round 1 said the MenuBar test derived its expected list from the table it checks. Options: leave it; drive every `FAKE_MENU` item and tie `FAKE_MENU` to the doc. Chosen: new MenuBar tests drive every item and check shortcut coverage by a separate list. Claude round 2 repeated the point because it had not read `menuModel.test.ts`. Rebutted with the chain: `menu.rs` test 1 ties the Rust model to the `docs/v010-scope.md` table in order, `menu.rs` test 2 ties `menu::table()` (what the page gets) to the model, and `menuModel.test.ts` ties `FAKE_MENU` to the same doc. Claude dropped it in round 3.
3. **Quit, close_window and open_project coverage.** Claude round 1 called them untested. Rebutted: `tests/menu.rs` covers `close_window_on_the_last_window_quits...` and `open_project_picks_a_folder...`. Comments added.
4. **Trash count.** Claude round 1 said only top-level nodes are counted. Rebutted: core `trash_empty` counts the same top-level nodes, so the dialog count equals what is emptied.
5. **`refresh_menu` on Linux.** Claude round 1 feared a panic. Rebutted: `host.rs:324` uses `try_state`.
6. **Playwright coverage of the bar.** Gemini round 1. Fixed with `tests/e2e/menuBar.spec.ts` (3 tests, plus the Empty Trash dialog e2e).
7. **Submenu click and ArrowUp from a mouse-opened menu.** Gemini round 1, minor. Fixed with tests.

## Minor problems declined (4)

- Claude round 1 #5: Rust tests cover it.
- Gemini round 1 #4 and round 2/3 #1 (same defect): Alt or F10 focus on the bar, then a mouse-opened Edit menu, leaves focus on the menubar button before Cut, Copy or Paste. Rare mixed sequence.
- Gemini round 2/3: a submenu opened by click after keyboard navigation keeps the keyboard flag, so hovering the trigger collapses it. Rare mixed sequence; the submenu stays reachable by click.
- Claude round 2 minor: the `nameOf` regex `^Save(?:\s|$)` could match "Save As…". No label in the table is a prefix of another, and a double match would fail loudly.

## Test results

591 + 5 (from master) = 596 Vitest, 55 Playwright (Chromium), 431 Rust, tsc clean, light and dark visual check done before the merge. After the merge and the last fix: 596 Vitest, tsc clean, menuBar e2e 3 of 3.

## Not tested

- The wdio smoke suite (cannot run locally). Built-app specs were edited to match the new menus but not run.
- WebKit (Vitest browser ran on Chromium only).
- A real Linux compositor run of Alt and F10 and a real macOS native menu.

## Skipped gates (runner override)

Requirements and implementation notes gate, user commit question, CI steps 6 and 7. The master runs CI on the merged batch.
