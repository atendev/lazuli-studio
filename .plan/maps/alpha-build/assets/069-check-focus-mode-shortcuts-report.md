# Decision report: 069 Check focus mode shortcuts

Question: do Ctrl+\ and a second F11 work in focus mode? Fix them if not.

## Decisions

1. **Is the app code broken, or the test setup?**
   - Options: (a) change the shortcut path in app code; (b) first prove the keys in the built app with input that works.
   - Choice: (b). Main thread, implementer.
   - Result: the debug app was built and run in a private virtual KWin (socket `wl-agent`, `GDK_BACKEND=x11`, own XDG dirs) and driven with `xdotool`. KWin's "Remote Control: xdotool is asking to control input devices" prompt blocked all synthetic input, which is why ticket 061 saw nothing fire. `[Xwayland] XwaylandEisNoPrompt=true` in the private `kwinrc` removes it.
   - With input on: F11 enters (fullscreen 1920x1080), the second F11 leaves (1100x800), the third enters. Ctrl+\ in focus mode hides the Binder (seen after leaving); a second Ctrl+\ shows it. Typing reaches the editor in focus mode.
   - Verdict: no app code change needed.

2. **Does hiding the native menu remove the accelerators?**
   - Answer: no. Both keys go through the in-app menu's `onShortcut` (`MenuBar.tsx`) on non-macOS, which does not depend on the native menu.
   - Made by: implementer.

3. **Regression coverage.**
   - Options: (a) none, since nothing was fixed; (b) two App tests so a later change cannot silently break the keys.
   - Choice: (b). Added "in focus mode F11 leaves it, and F11 again enters it" and "in focus mode Ctrl+\ still hides the Binder for when focus mode ends" in `apps/desktop/src/App.test.tsx`. Main thread.

4. **Private-session note for future GUI checks.** Saved outside the repo as the memory note `virtual-kwin-xdotool-prompt`. Main thread.

## Audit

Council round 1 (two seats; the GPT seat was skipped because Copilot credits were 18, at or below the 20 floor): claude APPROVE 8, gemini APPROVE 8. No blocking problems.

Minor problems declined:
- Vitest browser tests were not run locally (no Playwright browser can be downloaded here). CI runs them. Environment limit, not a defect. `tsc` and biome pass.
- Ctrl+\ in focus mode is only shown to work after leaving focus mode, because the Binder is hidden during it anyway.
- Tests dispatch synthetic keydown events and open no Document. The table mapping is covered by `MenuBar.test.tsx`, and editor focus by the built-app run.
- Tests cover non-macOS only; the in-app menu is not drawn on macOS.

## Not done

- CI not started (master runs it on the merged batch).
- Surfaced tickets: none.
