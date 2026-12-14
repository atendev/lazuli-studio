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
