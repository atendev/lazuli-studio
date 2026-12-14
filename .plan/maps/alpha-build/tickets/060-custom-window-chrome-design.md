---
type: prototype
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797214790
claimed_at: 2026-12-14T02:19:50Z
---

## Question

How do Lazuli's own title bar, menus and window controls look and behave, replacing the OS title bar and native menu bar?

The user reopened the decision on 2026-12-13: the native title bar and menu bar do not look good enough, and the app should draw its own. Must land before v0.1.0. This reverses the Window rows of [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md) and `docs/v010-scope.md`.

## To settle with the user

- Layout: where the Project name, menus and minimise, maximise and close sit. One row or two.
- Which windows: Project, start, About, Keyboard Shortcuts, and the in-app dialogs.
- What stays native. Proposal: the file and folder pickers stay native. The Empty Trash confirmation is native today.
- Window behaviour on Wayland and X11: drag, edge resize, double-click to maximise, tiling and snapping, shadow and corners. Check each in a throwaway undecorated Tauri window in a virtual desktop, never the user's screen.
- macOS and Windows later: `design-system/components.md` says macOS keeps its native menu bar.
- Menu keyboard use: Alt, arrow keys, Escape, mnemonics.
- Focus mode, which hides the menu today.

Skills: `impeccable`, `prototype`, `why` (read the reasons behind the old decision first).

## Screens

Title bar with menu closed and open, the start window, About, Keyboard Shortcuts. Each board has a light row on top and a dark row below.

## Done when

- [ ] The user has picked a design from the light and dark boards.
- [ ] `docs/v010-scope.md`, `docs/needed-screens.md` and `design-system/open-questions.md` say what was decided, and an ADR in `docs/adr/` records why the native chrome was dropped.
- [ ] Tickets 061 and 062 are updated to match.

## Handoff

Branch `t3/custom-window-chrome-design-3`, at the commit that adds this section. Commits carry no Co-Authored-By line. The user picked **option A, one row**, on 2026-12-13.

**Done**
- Scope docs, needed screens, open questions, layout, components, ADR 0004, tickets 061 and 062 all describe option A.
- Boards re-rendered and checked, with an Empty Trash dialog board added. Artifact: https://claude.ai/artifact/3Te3v2pU3kFdDwbKMnkLvm

**Council: round 1 used, four left.** `get_usage` seated claude and gemini; gpt was skipped (Copilot credits 18).
- claude: DISAPPROVE, 7, three minor. (1) No source for the Keyboard Shortcuts sizes: ticket 061 now gives the old sizes from `host.rs`. (2) Auto-mode choices not marked: marked in `docs/v010-scope.md`. (3) The ADR's 30px had no source: it now says as drawn on the boards.
- gemini: APPROVE, 8, six minor, all fixed: focus mode in 061 and 062, ADR reason, Left in a submenu, About and Shortcuts limits, dialog-open look, build ticket column.
- None declined or blocking. No seat has re-checked the fixes.

**Left, in order**
1. Round 2 with both seats (every fix came after their replies), on the diff of the docs, ADR and tickets 061 and 062 since `cfe07ba`.
2. Decision report at `../assets/060-custom-window-chrome-design-report.md`. Say that the 480x320 minimum, the scrim and dimmed menus, and the Empty Trash board have not been seen by the user.
3. Timing close, tick Done when, set `assets`, write `## Answer`, delete this section, commit, push.
4. PR against `wayfinder/alpha-build-master`, link it, return DONE.

**Read first**
- `.plan/maps/alpha-build/assets/060-window-chrome-notes.md`
- `docs/adr/0004-own-window-chrome.md`
- `git diff cfe07ba HEAD -- docs design-system .plan/maps/alpha-build/tickets`
