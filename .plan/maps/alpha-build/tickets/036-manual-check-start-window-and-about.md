---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T08:30:00Z
---

## Question

Check the start window and the About window in the built app.

## Decisions used

- [UI shell and start](./015-ui-shell-and-start.md): the Done test asked for a manual check in the built app. The local host has no `xvfb-run`, WebKitWebDriver or `tauri-driver`, so it was not run.

## Tests

- The tauri-driver smoke suite (ticket 028) opens the start window, creates a Project in a temp folder, shows the window title, and opens About from Help.

## Done when

- [ ] The smoke suite or the release checklist (ticket 030) covers: start window in both themes, New Project to the empty shell, an open failed dialog for a plain folder, and the About window.

## Notes

Surfaced by ticket 015. Fold it into ticket 028's smoke suite or ticket 030's manual checklist.

## Handoff

Branch `t3/smoke-start-window-about`. Work is in the wip commit on top of `2cbb8f5` (see `git log -1`). Council round count used: 0 (audit not yet run).

Done:
- `apps/desktop/tests/smoke/startwindow.spec.ts` (new) and `startwindowPage.ts` (new page-side helpers). `support.ts` and `scripts/smoke.ts` are untouched; no existing spec edited.
- The spec runs one app session: start window facts, light and dark theme (via `prefs_set` IPC, the call the native Theme menu makes), open failed dialog for a plain folder (real `project_open` rejection `NotAProject`, then the `open-failed` event `second_launch` sends; folder checked unchanged), About page (main window navigated to `/about`, version equals root `Cargo.toml` and `app_version`, both themes, then back to `/`), New Project to the empty shell (Binder rows Manuscript/Research/Trash, "No Document open", theme switch repaints).
- Proved the page helpers and selectors against the mocked UI in Chromium with a throwaway Playwright spec (passed, then deleted). `tsc --noEmit` and `biome check` are clean. `bun test scripts` passes 23.
- Run `bun install --frozen-lockfile` first; this worktree had no node_modules.

Left, in order:
1. Round 1 council audit (`council-audit` skill) on the ticket Done-when plus the diff.
2. Fix findings, up to five rounds.
3. Write the decision report to `.plan/maps/alpha-build/assets/036-manual-check-start-window-and-about-report.md` (no unslop), commit.
4. Tick the Done-when box, add `## Answer`, run the Timing close, delete this Handoff section, commit, push (no force; open a PR against `wayfinder/alpha-build-master` if the repo uses PRs and link it). No CI.
5. Return DONE with the Decisions line and Surfaced tickets.

Decisions to record in the report: the open failed route is IPC plus event, not a real second launch (single-instance needs a session bus the CI job may lack, and it cannot be proven locally). The About window can only be opened by the native Help menu, so the spec checks the `/about` route in the main window.

Surfaced ticket to return: "Manual checklist item: Help > About opens the small About window (size, title, focus)" | task | blocked-by 030.

Read first: the two new smoke files, `apps/desktop/src/About.tsx`, `StartScreen.tsx`, `OpenFailedDialog.tsx`.
