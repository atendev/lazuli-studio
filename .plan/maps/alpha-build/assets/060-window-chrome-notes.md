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

The full app design (`design-system/canvas/project/AppWindow.dc.html`) already has a custom title bar: 38px, name centred, a Binder toggle on the left, Search, Inspector toggle and Compile on the right. Option A matches its height and centred name, so those buttons can join the bar later.

## Draft answers to the other questions (not yet put to the grilling subagent)

- Windows: Project, start, About and Keyboard Shortcuts get the bar. About and Shortcuts get name and close only, with no menus. In-app dialogs stay as they are.
- File and folder pickers stay native. Empty Trash moves to the in-app `Modal`.
- macOS later: native menu bar and traffic lights. Windows later: same bar as Linux.
- Keyboard: Alt or F10 focuses the menus, Alt+letter opens one, arrows move, Escape closes and returns focus to the editor.
- Focus mode hides the whole bar.

## Grilling round 1 (sonnet, 2026-12-13): settled, these replace the draft answers

Layout A, B or C is the user's pick. Everything else is settled:

1. Project and start windows: menus plus minimise, maximise, close. About and Keyboard Shortcuts: title and close only, and Escape closes both (About does not do that today).
2. File and folder pickers stay native.
3. Empty Trash moves to the in-app `Modal`. It names the Project and the item count, and focus starts on Cancel.
4. Square corners and a 1px `--lz-border-strong` border drawn by the page. It stays when the window is tiled or snapped, and goes when maximised or fullscreen. The transparent-window route was turned down as untested.
5. Minimise, maximise, close, on the right, on every Linux desktop and Windows. Following the desktop's own button layout could come later.
6. Right-click on the bar does nothing. Only the bar suppresses the webview menu; the editor keeps its own.
7. Alt alone or F10 focuses the first menu. Alt counts only if no other key was pressed before release. Alt+F/E/V/H opens a menu. Left and Right change menu, Up and Down change item, Home and End, Enter runs, Right opens a submenu, Escape closes one level, then returns focus to where it was. Underlines show only after Alt. ARIA roles `menubar`, `menu`, `menuitem` (`menuitemradio` for Theme) with `aria-expanded` are required.
8. Focus mode hides the whole bar; Alt and F10 do nothing there. On leaving, the bar returns and focus goes back to the editor.
9. macOS later: native menu bar and traffic lights. Windows later: same bar as Linux.
10. An unfocused window dims the bar text and controls to `--lz-text-tertiary`.
11. A long Project name is cut with an ellipsis; the tooltip and the OS window title carry the full name. The window has a minimum width, so controls and a drag area always fit.

For 061: without OS decorations the bar takes 38px of the page, so fixed window sizes (About is 360x330) must grow by the bar height.
For 062: theme, zoom, Empty Trash and the other `rust:` menu items need a command the page can call.

## Boards published (2026-12-13)

Private artifact: https://claude.ai/artifact/3Te3v2pU3kFdDwbKMnkLvm (slug `13ea72c8-1deb-4133-96c5-f99848101a62`, version `1797215910-d7e4`).

Rendered offscreen in headless Electron and looked at, light and dark: popups, the B menu row and the app CSS are all correct. One change after looking: the start-window boards now show the menu closed, and a separate board shows File open with the greyed items. 
**The user picked option A on 2026-12-13.** They saw the settled list with the question and raised no objection.

Settled after the pick, in auto mode, because the docs needed an answer: with a dialog open the scrim starts below the bar, the window still moves and closes, and the menus are dimmed. Project and start windows get a 480x320 minimum. Rendered at 480px with a 59-character name, the menus, controls and a cut name all fit. An Empty Trash dialog board was added, because the 016 board showed the native one. The user has not seen that board yet.
