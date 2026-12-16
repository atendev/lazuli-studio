---
type: task
blocked_by: ["062"]
assets: []
claimed_by: wfm-alpha-build-master-1797385425
claimed_at: 2026-12-16T01:46:00Z
---

## Question

In focus mode, do Ctrl+\ and a second F11 work? Fix them if they do not.

## What is known

- Found by [Custom title bar and window controls](061-custom-title-bar-and-window-controls.md): under `xdotool` in a virtual KWin neither fired. It may be a limit of that setup. 061 did not change the path and nobody investigated.
- Focus mode hides the native menu, which may also remove its accelerators. Unchecked.

## Done when

- [ ] Both keys are shown to work in the built app, or are fixed with a test.

## Handoff

Branch `t3/check-focus-mode-shortcuts`. Attempt: council round 1 done, 0 of 5 spent beyond it. Tag `wfm-alpha-build-069-1797385425`.

**Done**
- Built the debug app (`cargo build -p lazuli-desktop`, `bun run build` in `apps/desktop` first). Ran it in a private virtual KWin (socket `wl-agent`, `GDK_BACKEND=x11`, own XDG dirs) on a copy of `fixtures/links/novel`, driven by `xdotool`.
- Cause of ticket 061's "keys do not fire": KWin's "Remote Control: xdotool is asking to control input devices" prompt blocks all synthetic input in the private session. `[Xwayland] XwaylandEisNoPrompt=true` in the private `kwinrc` removes it.
- With input on: F11 enters (fullscreen, 1920x1080), second F11 leaves (1100x800), third enters; Ctrl+\ in focus mode hides the Binder (seen after leaving), Ctrl+\ again shows it; typing reaches the editor in focus mode. No app code needed a fix.
- Added two tests in `apps/desktop/src/App.test.tsx` (F11 toggle round trip, Ctrl+\ in focus mode). `tsc` and biome pass. The Vitest browser tests could not run here (no Playwright browser can be downloaded); CI runs them.
- Memory note written outside the repo (`virtual-kwin-xdotool-prompt`).
- Council round 1 (two seats, GPT skipped: Copilot credits 18 <= 20): claude APPROVE 8, gemini APPROVE 8, no blocking. Minor: tests not run locally (both seats; environment limit, not a defect), Ctrl+\ in focus mode shown only after leaving (the Binder is hidden in focus mode anyway), tests dispatch synthetic keydown and use no open Document (the table mapping is covered by `MenuBar.test.tsx`; editor focus is covered by the built-app run), tests are non-macOS only (the in-app menu is not drawn on macOS). All declined.

**Left, in order**
1. Commit the test with this section as a `wip:` commit if not already, then write `.plan/maps/alpha-build/assets/069-check-focus-mode-shortcuts-report.md` (no unslop) and commit.
2. Tick the Done when box, write the resolution into the ticket, delete this section, run the Timing close, commit.
3. Push the branch (no force), open a PR against `wayfinder/alpha-build-master` if the repo uses PRs, link it. Skip CI.
4. Return DONE. Decision line: F11 and Ctrl+\ work in focus mode in the built app; 061's failure was KWin's xdotool Remote Control prompt; two App tests added. Surfaced: none (optionally a ticket to run `App.test.tsx` focus tests once CI reports).

**Files to read first:** `apps/desktop/src/App.test.tsx` (lines 215-266), `apps/desktop/src/MenuBar.tsx` (`onShortcut`).
