# 071 F10 from a fresh window: results (measured 2026-12-15 UTC)

Built app: the debug `lazuli-desktop` from the `t3-ca07fcdc` worktree (built 2026-12-15 19:46 UTC, at commit `f52ac0c`). `7e49d4a` (the latest commit that touched `MenuBar.tsx`) is an ancestor of that commit. `git diff --stat f52ac0c HEAD -- apps crates`, taken before this ticket's test edit, lists one file, `apps/desktop/src/App.test.tsx` (+53, tests only), so the app code is the same. Run in a private `dbus-run-session kwin_wayland --virtual` (socket `wl-f10`, own XDG dirs, `XwaylandEisNoPrompt=true` in its `kwinrc`), app on `GDK_BACKEND=x11`, input from `xdotool` through Xwayland (`task.sh`; it covers the X11 key path, not native Wayland key events), full-screen shots from Spectacle. "Fresh" means a newly launched Project window with no earlier state: the Document was opened and typed into after launch, as step 1 records. A Project (`lazuli new`, one Document "Chapter 1") was opened by path. The pointer was parked outside the window after the click, so hover cannot steer the bar.

`f10-crops.png` stacks seven crops (window top-left 500x240), top to bottom. Full shots: `a1-editor-focused.png`, `a2-f10-once.png`, `a6-typed-after-off.png`.

| # | Input | What the shot shows |
|---|---|---|
| 1 | Document opened, editor clicked, "hello" typed | Caret after "hello" in the editor; bar plain |
| 2 | F10 once | Focus ring on **File** |
| 3 | Down | File menu open |
| 4 | Escape | Menu closed; the bar keeps focus (ring on File). The caret blinks, so it is not used as evidence |
| 5 | F10 | Ring gone: bar left (toggle off) |
| 6 | type "Z" | Text reads "helloZ": focus went back to the editor |
| 7 | F10 | Ring on File again |

Conclusion: F10 pressed once from a fresh window with the caret in the editor enters the bar. The F10 branch in `MenuBar.tsx` toggles the bar off when it already has a nav state.

About ticket 065: its F10 shots equalled the Escape shot with the ring still on Edit. That fits an F10 that closed the bar's nav state but moved no focus: the start window has no earlier focused element to return to, so the Edit button kept DOM focus and its ring. Step 5 here shows the same close, with focus returning to the editor because there is one. This fits the code and these shots, but it was not rerun in the start window, so treat it as likely, not proven.

Not run: the Vitest browser test added for this ticket (no WebKit build on this host; CI runs it). `tsc` and biome pass. The test mirrors steps 2, 5 and 7 and checks focus on the "Name" field after step 5 in place of the typed "Z" in step 6.
