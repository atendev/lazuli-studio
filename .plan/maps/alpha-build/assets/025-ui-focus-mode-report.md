# 025 UI focus mode: decision report

Ticket 025. Branch `t3/ui-focus-mode-025`, from `t3/ui-focus-mode` at `3687ad1`. Auto mode, child of wayfinder-master. Council: single mode, Claude seat (Gemini weekly quota used up, Copilot credits 18 <= 20).

## Decisions

| # | Question | Options | Choice | By |
|---|---|---|---|---|
| 1 | Design of the cut-down focus screen | Hint left and count right in a 32 px footer; centred hint; hint over the text | Hint left, count right, 12 px tertiary tabular, 20 px side padding; light and dark mock in `025-screens-mock.html`. Not reviewed by the user. | main thread |
| 2 | How to go full screen and hide the menu | JS Tauri window API; a Rust command | Rust command `focus_mode_set(on)`: `set_fullscreen`, then `hide_menu`/`show_menu` (a menu failure is ignored, since macOS has no in-window menu) | main thread |
| 3 | Geometry saved while full screen | Save it; skip it | `lib.rs` skips Resized and Moved while full screen so the restore state keeps the window the writer placed | main thread |
| 4 | Remount the editor or hide the chrome | Remount; keep one view and drop the Binder, breadcrumb and status bar from the layout | One view kept, so cursor, scroll and undo survive (tested) | main thread |
| 5 | Esc handling | Always leave; leave unless another layer used the key | Leave unless the event was default-prevented or a dialog is open (find card, dialogs keep Esc) | main thread |
| 6 | Racing toggles | Ignore; ticket counter | Latest request wins; unmount leaves full screen, including while an enter is in flight (audit round 1 fix) | implementer, council seat |
| 7 | Done test in the built app | Run on a virtual KWin; narrow | Narrowed to Rust, Vitest and Playwright proof, as tickets 017 and 023 did. A built-app check ticket is surfaced. | main thread |

## Audit

Round 1: DISAPPROVE 6. Blocking: the design comparison did not compare to the mock (fixed: the Playwright test opens the mock and compares computed height, colours, size, padding, tabular numbers and justify, which found a real 16 px against 20 px padding gap, fixed in `styles.css`); built-app Done test not run (rebutted as above). Minor, fixed: undo assertion now checks the original text; unmount during enter.

Round 2: APPROVE 8. Minor problems declined:
- Hard-coded `20px` instead of a token: the design system has no 20 px space token (`--lz-space-5` is 16 px) and the approved mock says 20.
- The mock path assumes Playwright runs from `apps/desktop`: it always does (`bun run test:e2e`, the CI gate).
- The unmount test checks the last call, not final window state: the shell serialises window calls, and the fake has no state to read.

## Evidence

tsc and biome ci clean; clippy `-D warnings` clean; `cargo test --workspace` 409 pass (`cargo nextest` is not installed here); Vitest on Chromium 490 pass (11 in `focusMode.test.tsx`); Playwright 30 pass (2 new design comparisons light and dark, 1 flow); `bindings.ts` current. WebKit not run here. Skipped: council CI (master runs it), the built-app Done test.
