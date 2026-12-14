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

Branch `t3/custom-window-chrome-design-2`, at the commit that adds this section. No audit round has run. Commits carry no Co-Authored-By line.

**Done**
- The window probe is complete on Wayland and X11. Drag, resize, snap and all three buttons work. An undecorated window has square corners, no shadow, and no visible edge over another light window.
- One grilling round settled every question except the layout. The answers are in the notes file under "Grilling round 1".
- The boards are built: options A, B and C, plus About, Keyboard Shortcuts and bar states, light row above dark row. `060-screens-gen.py`, run from the repo root, needs its output path kept as it is and writes `060-screens-mock.html`.

**Not done: nobody has looked at the rendered boards, and they are not published.**

**Left, in order**
1. Look at the boards in both themes and fix what is wrong. Likely trouble: popup positions, the B menu row, app CSS leaking into the page. `html_preview` refuses a path and the file is 218 KB, so render it in a virtual desktop with a socket name of your own.
2. Publish `060-screens-mock.html` as a private artifact (`publish_files`, title "Lazuli window chrome", icon `window`). The `pages` guide topic was read; the page meets it.
3. Return QUESTIONS: the link, A, B or C, recommendation A.
4. After the pick: `docs/v010-scope.md` (Window rows, menus, focus mode), `docs/needed-screens.md` (rows 24, 27, 28, 36), `design-system/open-questions.md` (Native title bar), `design-system/components.md` (Menu, title bar), `docs/adr/0004-*`, tickets 061 and 062. Then the council, the decision report, the timing close and `## Answer`.

**Read first**
- `.plan/maps/alpha-build/assets/060-window-chrome-notes.md`
- `.plan/maps/alpha-build/assets/060-screens-gen.py`
- `docs/v010-scope.md`, Window section
