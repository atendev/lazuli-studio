---
type: task
blocked_by: ["017", "021"]
assets: []
claimed_by: wfm-alpha-build-master-1796956780
claimed_at: 2026-12-11T03:22:48Z
---

## Question

Build basic focus mode.

## Decisions used

- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Focus mode (full screen, hides title bar, menu, Binder, breadcrumb and status bar; the Esc hint fades; a faint footer with the Document word count only). Typewriter scrolling and dimming are later.
- Design: `design-system/canvas/project/FocusMode*.dc.html` is the later target; v0.1.0 needs the cut-down version.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- Focus mode, v0.1.0

## Tests

- Vitest browser: View > Focus mode and its shortcut enter it, Esc leaves it, the hint shows on entry and fades after the set time, the footer count updates live, and editing, auto-save and find still work.
- Entering and leaving keep the cursor, scroll position and undo history.
- Light and dark screenshot comparison with the approved design.

## Done when

- [ ] Focus mode is built from the approved cut-down design, with full screen toggled through the Tauri window API.
- [ ] **Done test:** in the built app on a virtual display, the shortcut makes the window full screen with only the text, the hint and the footer visible, and Esc restores the window as it was.

## Handoff

Branch `t3/ui-focus-mode`. Round 0 of the audit: no council has run. Auto mode, child of wayfinder-master, tag `wfm-alpha-build-025-1796956780`. Jev audit is skipped (parent ran it). Leave map.md alone.

Done (committed as `wip:`):
- Rust: `commands::focus_mode_set(on)` (fullscreen plus hide/show menu), registered in `lib.rs`, `bindings.ts` regenerated. `lib.rs` skips Resized/Moved geometry while fullscreen.
- UI: `src/focusMode.ts` (`useFocusMode`, `HINT_MS` 3000), wired in `ProjectWindow.tsx` (menu `focus_mode`, no Binder, crumb or status in focus, `.focus-footer` with hint and words), CSS in `styles.css`, `focusModeSet` fake.
- Tests: `src/focusMode.test.tsx` (10, pass on Chromium with `LAZULI_BROWSER=chromium`), `tests/e2e/focus.spec.ts` (2, pass).
- Design: `assets/025-screens-mock.html`, four screenshots `assets/025-focus-*.png`; `docs/needed-screens.md` row set to done; CHANGELOG line.

Left, in order:
1. Run full gates: `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo nextest run --workspace`, `bun run tsc`, `bun run biome ci --colors=off ..` in apps/desktop, full `LAZULI_BROWSER=chromium bunx vitest run`, full playwright. Check `git diff apps/desktop/src/bindings.ts` is current.
2. Done test on the built app: try an isolated KWin virtual session per the global rules (F11 or menu, window fullscreen, Esc restores). If not feasible, narrow it as tickets 017 and 023 did and surface a built-app check ticket (focus mode, light/dark, menu hidden on Linux).
3. Council audit round 1 (single-mode Claude seat if quota is out). Do not stage `.impeccable/` (untracked config from a design hook).
4. Write `assets/025-ui-focus-mode-report.md`, wf-time close, add `## Answer`, delete this section, commit, push without force, return DONE.

Read first: `apps/desktop/src/focusMode.ts`, `ProjectWindow.tsx`, `src-tauri/src/commands.rs`.
