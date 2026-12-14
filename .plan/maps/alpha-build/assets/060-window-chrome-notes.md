# Custom window chrome: working notes

## Measured (2026-12-13)

Throwaway Tauri 2.13.0 window, `decorations(false)`, KWin 6.8.2 virtual session, 1600x1000, scale 1. Source and geometry logs: `060-window-probe/` (throwaway, not part of the workspace).

| Behaviour | Wayland | X11 (`GDK_BACKEND=x11` on Xwayland) |
|---|---|---|
| Drag by `data-tauri-drag-region` | works | works |
| Double-click to maximise and restore | works | works |
| Drag to the left edge snaps to half, drag off restores size | works | works |
| KWin maximise, quick tile and fullscreen shortcuts | work | work |
| Edge resize: bottom-right corner, top edge, left edge | works | works |
| Maximise, restore, minimise and close buttons in the page | work | work |
| Close button fires `CloseRequested`, so the flush path can run | yes | yes |
| Right-click on the bar | the page gets `contextmenu`, KWin shows no window menu | same |
| Alt, Alt+F and F10 reach the page with no native menu | yes | yes |

KWin reports the same rectangle for frame, client and buffer. The second run put a probe window over another light window. The undecorated window has square corners and no shadow, and its edge disappears against the light window behind it. The design therefore needs a 1px border drawn by the page. Rounded corners and a shadow would need a transparent window with its own margin, which is not tested.

Second run: `run-2.sh`, `task-2.sh`, `result-2-*.txt`. Not tested: fractional scale, transparent windows, GNOME, a real X11 session, macOS, Windows.

Read in source, not measured:
- `tauri-runtime-wry` `undecorated_resizing.rs`: a 5px resize inset lies over the page and takes the press, so the top 5px of the title bar resizes. It is off when maximised or not resizable.
- tao `linux/window.rs:193`: on Wayland an undecorated window gets an empty GTK title bar to stop server-side decorations.
- Tauri's drag script skips buttons and `role="menuitem"` unless they carry the drag attribute.
- Needed permissions: start-dragging, internal-toggle-maximize, minimize, toggle-maximize, close.

## Why the native chrome was chosen

Planning ticket 007, decision 10: the user took the recommended native title bar and menu bar over a custom title bar or no menu. The report gives no reason beyond the recommendation. Decision 21 makes focus mode hide both.

## Design options (proposals, nobody has chosen)

- **A, one row (recommended).** 38px (`--lz-titlebar-height`): File Edit View Help on the left, Project name centred, window controls on the right. Keeps the menus visible and costs the least height.
- **B, two rows.** Title row with name and controls, menu row below. Closest to today, most height.
- **C, one row with a menu button.** One button opens all the menus. Quietest, hides the menus one click deeper.

The full app design (`design-system/canvas/project/AppWindow.dc.html`) already has a custom title bar with Compile. Not read yet; check A against it.

## Draft answers to the other questions (not yet put to the grilling subagent)

- Windows: Project, start, About and Keyboard Shortcuts get the bar. About and Shortcuts get name and close only, with no menus. In-app dialogs stay as they are.
- File and folder pickers stay native. Empty Trash moves to the in-app `Modal`.
- macOS later: native menu bar and traffic lights. Windows later: same bar as Linux.
- Keyboard: Alt or F10 focuses the menus, Alt+letter opens one, arrows move, Escape closes and returns focus to the editor.
- Focus mode hides the whole bar.
