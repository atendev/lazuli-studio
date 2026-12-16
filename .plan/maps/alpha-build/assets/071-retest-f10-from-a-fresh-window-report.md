# Decision report: 071 Retest F10 from a fresh window

Question: does F10 open the in-app menu bar from a fresh window in the built app?

## Decisions

1. **Which build to test.**
   - Options: (a) build this branch's debug app (long Tauri build); (b) reuse the debug `lazuli-desktop` from the `t3-ca07fcdc` worktree after proving its app code matches.
   - Choice: (b), implementer. Commit ancestry (`7e49d4a`, the last `MenuBar.tsx` change, is an ancestor) and `git diff --stat` (only `App.test.tsx` differs, tests only) back it.

2. **How to drive it.**
   - Options: (a) reuse 065's fake-input harness; (b) `xdotool` under Xwayland in a private KWin with `XwaylandEisNoPrompt=true` (the 069 recipe).
   - Choice: (b), implementer. Limit: covers the X11 key path, not native Wayland key events. Stated in the results.
   - /tmp quota blocked copying the 327 MB binary, so it ran in place.

3. **What "fresh window with focus in the editor" means.** A new Project window, Document opened, caret clicked into the editor, "hello" typed, pointer parked outside the window so hover cannot steer the bar. Implementer.

4. **Result.** F10 once: ring on File. Down: File menu opens. Escape: menu closes, bar keeps focus. F10: bar left. Typing "Z" lands in the editor. F10: enters again. No app bug.

5. **Why 065 saw identical shots.** Chosen explanation: F10 pressed with nav state present closes it, and the start window had no earlier focused element, so the Edit button kept DOM focus and its ring. Marked likely, not proven (not rerun in the start window). Implementer; the gemini round 1 problem about an inexact "matched the Escape shot" claim led to this wording.

6. **Regression test.** Options: (a) none, nothing was fixed; (b) one Vitest browser test for the toggle. Choice: (b), implementer. Not run locally (no WebKit); `tsc` and biome pass; CI runs it.

## Audit

- Round 1 (claude haiku, gemini-4-neon; gpt skipped, Copilot credits 18 at or below the 20 floor): claude DISAPPROVE 7, gemini APPROVE 8. All problems minor. Fixed: shots showed only the bar so editor focus was inferred, and where focus went after toggle-off was unshown (harness rerun with the typed "Z" step, crops widened to include the editor); build-equivalence claim was asserted (now commit ancestry and diff stat); 065 wording; inverted shot names.
- Round 2: claude APPROVE 8, gemini APPROVE 8. Verdict APPROVE.

Minor problems declined or accepted:
- The new test is unrun locally (environment limit, CI runs it).
- Xwayland key path only, not native Wayland (stated).
- The 065 explanation is not rerun in the start window (stated as likely).
- Caret remark in the step 4 table fixed after the last round (wording only).

## Not done

- CI not started (master runs it). Surfaced tickets: none.
