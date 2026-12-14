# 0004. Lazuli draws its own title bar, menus and window controls

Date: 2026-12-13. Status: accepted. Replaces the native title bar and menu bar that `docs/v010-scope.md` first set for v0.1.0.

## Context

The v0.1.0 scope took the OS title bar and a native menu bar because they were the recommended option. Planning ticket 007 records no other reason. Once the app was built, the user found that they did not look good enough. On Linux they are GTK widgets that ignore Lazuli's theme tokens and take two rows above the page, while the full app design has one 38px bar.

A throwaway Tauri 2.13.0 window without OS decorations was tested on KWin 6.8.2, on Wayland and on Xwayland. Dragging, double-click to maximise, snapping, edge resize and the three window buttons all worked, and Close still fired the event that saves unsaved text. The window had no shadow and no rounded corners, and its edge vanished over another light window. GNOME, a real X11 session, fractional scaling, transparent windows, macOS and Windows were not tested.

## Decision

On Linux, and on Windows later, every window is undecorated and the page draws one 38px bar: menus on the left, the name centred, window controls on the right. The page also draws a 1px border and keeps square corners. macOS keeps its native title bar, traffic lights and menu bar. The file and folder pickers stay native, and the Empty Trash confirmation becomes an in-app dialog.

Options turned down:

- Keep the native chrome. It can't follow the theme.
- Two rows, with the menus under the title. The second row as drawn on the boards is 30px high, and it gains nothing but familiarity.
- One menu button. Every menu is one click deeper.
- A transparent window with its own shadow and rounded corners. It is untested, and it needs a margin that affects resizing and snapping.

The behaviour is in `docs/v010-scope.md`, and the look is in `design-system/components.md`.

## Consequences

- Lazuli now owns what the OS gave for free: keyboard use of the menus, screen reader roles, shortcuts, the clipboard items and the window buttons.
- The bar takes 38px of the page, so fixed window sizes grow by that much.
- The desktop's window menu no longer opens on a right-click on the bar, and the desktop's own button order is ignored.
- A desktop that draws no shadow shows a flat window. The border marks its edge.
- macOS and the other platforms need separate window setup, and both menu paths must offer the same items.
- The untested desktops need a check before Lazuli claims support for them.
