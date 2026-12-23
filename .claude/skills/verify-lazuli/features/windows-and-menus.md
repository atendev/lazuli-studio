# Windows and menus (rows 11 to 17, 29)

## Sub-features
In-app menu bar; About and Keyboard Shortcuts windows; Save failed dialog with the native GTK save dialog; focus mode (menu and F11); window size and position restore; the rounded window edge.

## How to get to it (user POV)
Click the menus in the title bar; press F11; resize or move the window and quit.

## Driving it with this harness
`ctx.Run.menu(top, item)` clicks the in-app menu; windows are read from KWin (`windows()`: caption, active, fullScreen, geometry); size and position are set with a KWin script (`set_geometry`). Row 13 `chmod -R a-w` the scratch Project, types, drives the GTK dialog by keyboard, and watches `org.freedesktop.FileManager1` with `dbus-monitor` on the private bus. Row 29 puts a grey backdrop window (`backdrop.py`) behind the app and samples corner, edge and shadow pixels, with a copy of the user's effect settings (`usersettings.py`).

## Gotchas
- The GTK folder chooser ignores a typed path plus Enter; the harness clicks Home, the folder, Open (fixed 1600x1000 layout).
- A virtual output draws no shadow even for a decorated window, so the shadow and blur half of row 29 stays human.
- On the next launch KWin pushes an X11 window back inside the output, so a saved position that hangs off an edge comes back different. An 800 px tall window at y 222 on the 1000 px output returns at y 200. Row 17 moves to a spot where the window fits.
