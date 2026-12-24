# v0.1.0 feature scope

Decided with the user on 2026-12-09 in the v0.1.0 feature scope ticket (`.plan/maps/alpha-planning/tickets/007-v010-feature-scope.md`). This page lists what the v0.1.0 app window ships. The alpha-build map turns it into build tickets.

Each part is marked **v0.1.0**, **later** or **out**. "Later" means a later release, with no version chosen yet. "Out" means it is outside the plan's scope (see the map's Out of scope).

Already settled before this ticket: native Projects only, New Project with one blank template (Manuscript, Research, Trash), open, Binder add, rename, reorder and trash, Markdown editing in the CodeMirror 6 live preview, and atomic saves.

## Window

| Part | Scope | Detail |
|---|---|---|
| Title bar | v0.1.0 | Lazuli draws its own, 38px high, in one row: the menus on the left, the Project name centred, then minimise, maximise and close on the right (ADR 0004). Details under "Title bar and window controls". |
| Menu bar | v0.1.0 | In-app menus in the title bar. Contents and keyboard use below. |
| Toolbar | later | No toolbar in v0.1.0. The design's Compile button arrives with compile. |
| Windows | v0.1.0 | One window per Project, several Projects open at once. New Project and Open Project open a new window. If the start screen is showing, its window is reused. Opening a Project that is already open brings its window forward. Closing the last window quits. |
| Launch | v0.1.0 | Reopens every Project that was open when Lazuli last quit. The start screen shows when nothing reopens, including when every reopen fails. A Project that fails to reopen shows the open failed dialog. |
| Restore on reopen | v0.1.0 | The open Document, its cursor and scroll position, Binder folder expansion, window size and Binder width. The project format ticket decides where this state is stored. |

### Title bar and window controls

This covers Linux, and Windows later. On macOS the OS title bar, the traffic lights and the native menu bar stay.

- **Windows.** Project windows and the start window have the menus and all three controls. The start window's title is "Lazuli". About and Keyboard Shortcuts have only a title and a close button, and Escape closes both.
- **Moving and sizing.** Dragging any empty part of the bar or the name moves the window. Double-click maximises and restores. Edges and corners resize. About has a fixed size, and neither About nor Keyboard Shortcuts can be maximised. Snapping and tiling by the desktop keep working.
- **Close button.** It takes the same path as File > Close Window, so unsaved text is written first.
- **Edge.** Corners are rounded (`--lz-radius-window`, 12px), with an inset hairline (`--lz-window-edge`) drawn by the page. Where no compositor runs the corners are square and the hairline stays. Both stay when the window is snapped or tiled, and go when it is maximised or full screen. See [Window edge](../design-system/foundations/layout.md#window-edge).
- **Right-click** on the bar does nothing. The editor keeps its own context menu.
- **Window not focused.** The bar's text and controls dim to `--lz-text-tertiary`.
- **Long Project names** end in an ellipsis. The tooltip and the OS window title (used by the taskbar) carry the full name. A Project or start window is never narrower than 480px, so the menus, the controls and a place to drag always fit. (The minimum was set in auto mode on 2026-12-13 and is not yet reviewed by the user.)
- **With a dialog open**, the scrim covers the page below the bar. Dragging and the window controls still work. The menus are dimmed and don't open. (Set in auto mode on 2026-12-13, not yet reviewed by the user.)
- **Native dialogs.** The file and folder pickers stay native. Empty Trash asks in an in-app dialog that names the Project and the number of items, with focus on Cancel.

### Menus

- **File**: New Project, Open Project, Open Recent, New Document, New Folder, Save, Close Window, Quit.
- **Edit**: Undo, Redo, Cut, Copy, Paste, Find, Replace, Rename, Move to Trash, Empty Trash.
- **View**: Focus mode, Hide Binder, Theme (System, Light, Dark), Zoom in, Zoom out, Actual size.
- **Help**: Keyboard Shortcuts, About Lazuli. Keyboard Shortcuts opens a small window listing the formatting shortcuts and the Binder's Alt+Arrow move (`docs/formatting-shortcuts.md`), built from the keys the editor and the Binder bind.

The menu bar in order, with each item's shortcut and who handles it (`CmdOrCtrl` is Cmd on macOS and Ctrl elsewhere). `menu: x` sends `menu { action: x }` to the focused window for the UI to handle; `rust` is handled by the desktop shell; `native` is the clipboard item, which acts on the editor or field that had focus before the menu opened (the OS menu item on macOS). On Linux and Windows the page draws the menu bar and runs these items through the `menu_invoke` command, and runs the shortcuts itself; macOS keeps the native menu built from the same table. Items marked "project" are disabled while the focused window shows the start screen. A test checks the menu against this table.

| Menu | Item | Shortcut | Handled by | Project |
|---|---|---|---|---|
| File | New Project | CmdOrCtrl+Alt+N | rust: new_project | |
| File | Open Project | CmdOrCtrl+O | rust: open_project | |
| File | Open Recent | | rust: open_recent | |
| File | New Document | CmdOrCtrl+N | menu: new_document | project |
| File | New Folder | CmdOrCtrl+Shift+N | menu: new_folder | project |
| File | Save | CmdOrCtrl+S | menu: save | project |
| File | Close Window | CmdOrCtrl+W | rust: close_window | |
| File | Quit | CmdOrCtrl+Q | rust: quit | |
| Edit | Undo | CmdOrCtrl+Z | menu: undo | project |
| Edit | Redo | CmdOrCtrl+Shift+Z | menu: redo | project |
| Edit | Cut | CmdOrCtrl+X | native | |
| Edit | Copy | CmdOrCtrl+C | native | |
| Edit | Paste | CmdOrCtrl+V | native | |
| Edit | Find | CmdOrCtrl+F | menu: find | project |
| Edit | Replace | CmdOrCtrl+H | menu: replace | project |
| Edit | Rename | F2 | menu: rename | project |
| Edit | Move to Trash | | menu: move_to_trash | project |
| Edit | Empty Trash | | menu: empty_trash | project |
| View | Focus mode | F11 | menu: focus_mode | project |
| View | Hide Binder | CmdOrCtrl+\ | menu: hide_binder | project |
| View | Theme > System | | rust: theme_system | |
| View | Theme > Light | | rust: theme_light | |
| View | Theme > Dark | | rust: theme_dark | |
| View | Zoom in | CmdOrCtrl+= | rust: zoom_in | |
| View | Zoom out | CmdOrCtrl+- | rust: zoom_out | |
| View | Actual size | CmdOrCtrl+0 | rust: zoom_reset | |
| Help | Keyboard Shortcuts | | rust: shortcuts | |
| Help | About Lazuli | | rust: about | |

Keyboard use of the in-app menus:

- Alt on its own, or F10, focuses the first menu. Alt counts only if it is released with no other key pressed. Alt+F, E, V or H opens that menu. The underlined letters show only after Alt.
- Left and Right change menu. Up and Down move between items, Home and End jump to the first and last, and Enter runs the item. Right opens a submenu, and Left inside a submenu closes it and goes back to its parent item.
- Escape closes one level. From the top level it returns focus to where it was.
- The menus have the ARIA roles `menubar`, `menu` and `menuitem`, with `menuitemradio` for Theme, and `aria-expanded` on anything that opens.
- In focus mode the menus are hidden, and Alt and F10 do nothing. The shortcuts in the table still work.

Move to Trash has no menu shortcut because Delete and Backspace belong to the editor.

Keys on a focused Binder row (they never reach the editor and match no accelerator above):

| Key | On | Does |
|---|---|---|
| Enter | Manuscript or Research Document row | Moves focus to the editor. The arrow keys, Home and End only move the selection and keep focus on the Binder. |
| Delete | Manuscript or Research row | Moves the Item to the Trash |
| Backspace | Top-level Trash row | Puts it back where it came from. Nothing happens on a row inside a trashed Folder. |
| Delete | Top-level Trash row | Opens a dialog that names the Item and the Project, with focus on Cancel. Confirming moves only that Item to the system trash. Nothing happens on a row inside a trashed Folder. |

The core architecture ticket picked auto-save (`docs/core-architecture.md`). File also has **Save** (Ctrl+S), which saves at once. The close with unsaved changes prompt stays later. The file changed outside Lazuli dialog is v0.1.0.

## Binder

| Part | Scope | Detail |
|---|---|---|
| Rows | v0.1.0 | Icon and title only. |
| Resize | v0.1.0 | Drag the edge to change the width. |
| Hide | v0.1.0 | View > Hide Binder, with a shortcut. Focus mode also hides it. |
| Word count per row | later | Comes with targets and the outline. |
| Vault link rows and badge | out | Obsidian integration. |

## Editor

| Part | Scope | Detail |
|---|---|---|
| Panes | v0.1.0 | One pane, one Document. Selecting a Folder or a file the editor can't show gives an empty state. |
| Breadcrumb | v0.1.0 | Above the editor, the Document's Binder path, such as "Part one / 02 Grinding". |
| View tabs (Text, Corkboard, Outline) | later | Arrive with the corkboard and outline. |
| Find and replace | v0.1.0 | In the open Document only: Ctrl+F finds, Ctrl+H replaces. A themed CodeMirror search panel. |
| Project-wide search | later | |
| Split editor | later | One pane until the core save model is proven. Two panes on the same file raise sync questions. |
| Scrivenings | later | Needs a multi-Document view and per-file saves. |
| Corkboard | later | Needs storage for synopsis, label and status. |
| Outline | later | Same reason as the corkboard. |
| Task list checkboxes | later | A task item renders as a list item, with `[ ]` or `[x]` shown as text after the marker. There is no checkbox to click. See [Kept forms](markdown-dialect.md#kept-forms-in-v010). |
| Table rendering | later | A GFM pipe table shows as a source block. Rendering one needs a design that keeps its place and height when the cursor enters it, because the cursor never moves other lines. See [Live preview](markdown-dialect.md#live-preview-in-v010). |

## Inspector

| Part | Scope | Detail |
|---|---|---|
| Inspector panel | later | No right-hand panel in v0.1.0. Frontmatter is edited through the editor's Properties pill. |
| Synopsis, metadata (label, status, target), notes, snapshots | later | Their storage is part of the roadmap after v0.1.0. |
| Linked vault notes | out | Obsidian integration. |

## Status bar

| Part | Scope | Detail |
|---|---|---|
| Document word count | v0.1.0 | Left side. Counts as described under Word count. Updates live as the writer types. |
| Save state | v0.1.0 | Right side, in text, never animated. The values come from the save model in the core architecture ticket. |
| Selection count, character count | later | |
| Session words | later | |
| Target progress, Manuscript total | later | Comes with targets. |
| Vault sync state | out | Obsidian integration. |

### Word count

A Document's word count is the words a reader would see. It skips the frontmatter, Markdown marks, link targets (the display text counts) and the note text of Annotations and Comments (`%%…%%`). Inline footnote text (`^[…]`) counts. The core architecture ticket decides whether the UI or the core counts.

## Focus mode

| Part | Scope | Detail |
|---|---|---|
| Basic focus mode | v0.1.0 | View > Focus mode (with a shortcut) goes full screen and hides everything but the Document's text: the title bar with its menus and window controls, the Binder, breadcrumb and status bar. The only extras are the Esc hint and footer below. Esc leaves, and focus goes back to the editor. |
| Esc hint | v0.1.0 | "Esc to leave focus mode" shows on entry, then fades. |
| Footer | v0.1.0 | A faint footer with the Document word count only. |
| Session words in the footer | later | |
| Typewriter scrolling, dimming other paragraphs, custom backgrounds | later | |

## Command palette

| Part | Scope | Detail |
|---|---|---|
| Command palette (Ctrl+K) | later | v0.1.0 uses the menu bar and shortcuts. |
| Vault notes group | out | Obsidian integration. |

## Settings and theme

| Part | Scope | Detail |
|---|---|---|
| Settings window | later | No settings window in v0.1.0. |
| Theme | v0.1.0 | Follows the OS by default. View > Theme overrides it with System, Light or Dark. Lazuli remembers the choice for all windows. |
| Editor text size | v0.1.0 | View > Zoom in, Zoom out and Actual size, remembered for all windows. |
| Editor font choice | later | Goes with the settings window. |

## Screens

`docs/needed-screens.md` lists the screens this scope needs, each in light and dark.
