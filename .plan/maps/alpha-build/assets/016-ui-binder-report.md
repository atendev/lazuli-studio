# 016 UI Binder: decision report

Council: Claude seat only (single-mode, haiku). Gemini and GPT were out of quota.

## What is built
Binder tree with icons (Manuscript, Research, Trash, Folders, Documents, PDF, image, other), inline rename with hints, "+" header menu, context menus, drag reorder, Trash and Put Back, Empty Trash through the new native `trash_empty_ask` command with the designed wording C, width drag and keys, Hide Binder, `beforeBinderAction()` hook, `binder_changed` replaces the whole tree and keeps selection and expanded Folders. Tests: 71 Vitest browser, 13 Playwright (5 new in `tests/e2e/binder.spec.ts`), 385 Rust nextest.

## Decisions
| # | Question | Choice | Who |
|---|---|---|---|
| 1 | Drop on the Trash | Calls `item_trash`; core refuses `item_move` into the Trash | Implementer |
| 2 | Index sent by `item_move` | The final index; a move down inside one parent subtracts one | Implementer |
| 3 | Enter on an invalid name | Keeps the field open with the hint; Escape cancels; blur on an invalid name cancels | Implementer |
| 4 | Escape | Closes the "+" menu and the context menu (the "+" menu did not before; found by the Playwright test) | Implementer |
| 5 | Section rows | Carry `aria-label`; the tree is a labelled ARIA tree | Implementer |
| 6 | Biome a11y ignores | Each carries a reason: the tree element handles every key, so row click, chevron click and the group role are mouse shortcuts or ARIA tree structure; `autoFocus` only exists because the writer asked to rename | Implementer |
| 7 | Playwright mock | Stateful in-page core stand-in with `mockIPC(..., {shouldMockEvents:true})` and `emit` from `@tauri-apps/api/event`; no `mv`/`sed`/`cp` | Implementer |
| 8 | Built-app Done test | One bounded attempt on an isolated KWin: the debug app with embedded frontend launched and rendered the real Binder (`016-built-app-launch.png`). Driving it failed: xdotool is stopped by a Remote Control permission prompt, and `KWIN_WAYLAND_NO_PERMISSION_CHECKS=1` did not remove it. Narrowed to the Rust and Playwright proof | Implementer |

Surfaced: "Built-app Binder walkthrough" (task, blocked by 028-end-to-end-suites).

## Audit
Round 1: DISAPPROVE 6. Blocking: no built-app walkthrough (rebutted, see decision 8); Hide Binder shortcut only half covered (rebutted: `App.test.tsx` emits `menu-chosen hide_binder` twice). Minor fixed: dead `isOpenable` and `kind` argument removed. Minor declined: dotted Document title gets the "other" icon (follows the approved icon rule), blur reverts an invalid rename (approved design), grip clipped 3px (unverified, cosmetic), drag listeners on unmount (not reachable).
Round 2: APPROVE 8 (Claude seat). Minor, accepted: built-app walkthrough narrowed and surfaced as a task; dotted Document title icon kept.

## Gates
cargo fmt, clippy -D warnings, nextest 385 pass, Vitest browser 71 pass, `LAZULI_BROWSER=chromium bun run ci` pass (WebKit gate not run on this host; the tauri-driver smoke suite is skipped without xvfb-run, WebKitWebDriver and tauri-driver).
