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

Branch `t3/custom-window-chrome-design`, at the commit that adds this section. No audit round has run and no grilling subagent was started.

**Done**
- The undecorated-window probe ran on Wayland and X11 in a virtual KWin. Results, gaps, design options and draft answers are in the notes file below.

**Left, in order**
1. Optional probe gaps: edge resize on X11, the three window buttons, and a look at corners and shadow. Use a unique socket name (`wl-chrome060`); another agent was using `wl-agent`. `run.sh` and `task.sh` point at a scratchpad that may be gone, so fix the paths.
2. Run the grilling subagent (`sonnet`) on the draft answers.
3. Build the boards as `assets/060-screens-mock.html`: title bar with the menu closed and open, start window, About, Keyboard Shortcuts, for options A, B and C. Light row on top, dark row below. Use `tokens.css` and the real `styles.css` classes.
4. Publish them as a private artifact and return QUESTIONS with the link, the options and the recommendation.
5. After the user picks: `docs/v010-scope.md`, `docs/needed-screens.md`, `design-system/open-questions.md`, `design-system/components.md` (macOS menu line), an ADR `docs/adr/0004-*`, tickets 061 and 062, then the council, the decision report, the timing close and `## Answer`.

**Read first**
- `.plan/maps/alpha-build/assets/060-window-chrome-notes.md`
- `design-system/components.md` (Menu, Dialog), `design-system/tokens.css`
- `apps/desktop/src/styles.css`, `StartScreen.tsx`, `About.tsx`, `ShortcutHelp.tsx`
- `docs/v010-scope.md`, Window section
