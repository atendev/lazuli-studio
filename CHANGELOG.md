# Changelog

All notable changes to Lazuli are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-23

The first release: a writing app for Linux that keeps each Project as plain Markdown files in a folder.

### Added

- Projects: New Project opens its dialog at once, with Location set to your home folder. Name the Project and press Create, or use Choose… to put it somewhere else. It makes a folder with Manuscript, Research and Trash. Open Project and Open Recent open others, each in its own window.
- Window: Lazuli draws its own 38px title bar and window controls in the Project, start, About and Keyboard Shortcuts windows. Project windows show the open Document and Project name with a dot for unsaved text, and the start window shows "Lazuli" with minimise, maximise and close buttons; drag the bar to move the window, double-click it to maximise, and drag an edge to resize. They are never narrower than 480px. About and Keyboard Shortcuts have a title and a close button, and Escape closes them. Closing a window saves unsaved text first. Windows have rounded 12px corners with a fine inset edge, and square corners where no compositor runs. On X11 they follow the screen's text scale. Inputs are 32px high with an accent border and a soft halo when focused, and dialog buttons are 32px high.
- Menus: File, Edit, View and Help sit on the left of the title bar. Alt on its own or F10 focuses them, Alt+F, E, V or H opens one, and the arrow keys, Enter and Escape move through them. The shortcuts work on the start screen too, except for items that need a Project. In focus mode the menus are hidden, Alt and F10 do nothing, and the shortcuts still work. Empty Trash asks in a dialog inside the window, with focus on Cancel.
- Binder: add Documents and folders, rename them, drag to reorder, move them to the Trash, put them back and empty the Trash into the system trash. Drag the edge to resize the Binder, or hide it. Renaming or moving a Document updates the links to it. Rows show a keyboard focus highlight and a tooltip when a name is cut off. F2 renames, Enter opens or closes a Folder, and Enter or a click on a Document outside the Trash moves into the editor. Drag shows a drop line and a dimmed row, and scrolls the list near its edges. Alt+Arrow moves a row by keyboard, and both ways of moving are announced to screen readers. Moving to the Trash by drop, Delete key, context menu or menu shows an Undo toast. On a top-level Trash row, Backspace puts it back and Delete removes that item for good after asking. Empty Trash from the menu on an empty Trash says so in a toast. The context menu stays inside the window and takes keyboard focus.
- Editor: live preview of Markdown, including headings, emphasis, underline, highlight, quotes, lists, scene breaks, links between Documents and images in the Project. Frontmatter folds into a Properties pill. Markdown that Lazuli does not render yet is kept as written.
- Formatting shortcuts for inline marks, headings, quotes, lists, scene breaks and links. Help > Keyboard Shortcuts lists them.
- Find and replace in the open Document. The card shows the match count, announces it, highlights the current match, disables its buttons when nothing matches, and never covers a match on the first line.
- Word count and save state in the status bar.
- Inter, Literata and JetBrains Mono ship with the app, so text looks the same on every machine. Scrollbars are thin and follow the theme.
- Auto-save, and Save with Ctrl+S. If a save fails, you can retry, save a copy, keep editing or close anyway. The dialog has a Details block with Copy details, and Show in folder after you save a copy. Action failed names the rename, move or put back that failed.
- Changes made in other apps, such as Obsidian, show up in the open Project. If they overlap with your own edits, you choose which to keep, and Lazuli keeps a snapshot of the other. If you save while another app is part way through writing the same file, Lazuli asks which version to keep.
- Lazuli reopens your Projects where you left them: the open Document, cursor, scroll position, expanded folders, window size and Binder width.
- Focus mode (View > Focus mode or F11, Esc leaves): full screen with only your text and a faint word count. The title bar and its menus are hidden, and they return when you leave. The mouse has a way out too, and the text wraps once when the mode starts.
- System, light and dark themes, and zoom.
- Spellcheck with your system's dictionaries, and input methods such as fcitx5. After a Mozc commit, Ctrl+Backspace turns the word back into an open composition, shown once, in the editor and in the Name, rename, Find and Replace with fields.
- Dialogs, the menu bar and the Start screen: the Start screen cuts long names and stacks under 640px. Dialogs trap Tab, return focus to what opened them, close on Escape (except the Outside change dialog, which you must answer) and wrap long names with their buttons pinned. Menus light one row for pointer and keyboard alike, jump to a row by its first letter, and open inside the window. About shows "Version unknown" when it cannot tell, and Keyboard Shortcuts has a Binder group. Dialogs fade in, and less so with reduced motion.
