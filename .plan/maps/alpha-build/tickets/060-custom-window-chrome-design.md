---
type: prototype
blocked_by: []
assets: [060-screens-mock, 060-window-chrome-notes, 060-custom-window-chrome-design-report]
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

- [x] The user has picked a design from the light and dark boards.
- [x] `docs/v010-scope.md`, `docs/needed-screens.md` and `design-system/open-questions.md` say what was decided, and an ADR in `docs/adr/` records why the native chrome was dropped.
- [x] Tickets 061 and 062 are updated to match.

## Answer

Lazuli draws one 38px bar in every window: File, Edit, View and Help on the left, the Project name centred, then minimise, maximise and close on the right. The user picked this layout (option A) from light and dark boards on 2026-12-13. The native chrome was dropped because it did not look good enough and can't follow the theme (`docs/adr/0004-own-window-chrome.md`).

- About and Keyboard Shortcuts have only a title and a close button. Escape closes both.
- The window has square corners and a 1px border, because an undecorated window gets no shadow on KWin.
- File and folder pickers stay native. Empty Trash becomes an in-app dialog.
- macOS keeps its native title bar and menu bar.
- Focus mode hides the whole bar.

Dragging, snapping, resizing and the buttons worked in a throwaway undecorated window on KWin, on Wayland and Xwayland. GNOME, a real X11 session, fractional scaling, macOS and Windows were not tested.

Behaviour is in `docs/v010-scope.md`, the look in `design-system/components.md`. The boards are in `../assets/060-screens-mock.html`.

**Not yet seen by the user:** the 480x320 minimum window size, the scrim that starts below the bar with dimmed menus, and the Empty Trash dialog board.

Excluded: two rows, a single menu button, and a transparent window with its own shadow and rounded corners.

Timing: wall 32m, active 25m, user 4m, wait 2m, blocked 0s | setup 39s, grill 13m, implement 7m, audit 9m (2 rounds) | tools 137 (11 subagent) | limits 0, compactions 0, handoffs 3 | ctx peak 158k | cost $7.01 opus-5-5 + $0.14 sonnet-5-5 + $0.02 haiku-5-5
