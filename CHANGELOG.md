# Changelog

All notable changes to Lazuli are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-15

The first release: a writing app for Linux that keeps each Project as plain Markdown files in a folder.

### Added

- Projects: New Project opens its dialog at once, with Location set to your home folder. Name the Project and press Create, or use Choose… to put it somewhere else. It makes a folder with Manuscript, Research and Trash. Open Project and Open Recent open others, each in its own window.
- Window: Lazuli draws its own 38px title bar and window controls in the Project, start, About and Keyboard Shortcuts windows. Project and start windows show the Project name (the start window shows "Lazuli") with minimise, maximise and close buttons; drag the bar to move the window, double-click it to maximise, and drag an edge to resize. They are never narrower than 480px. About and Keyboard Shortcuts have a title and a close button, and Escape closes them. Closing a window saves unsaved text first.
- Menus: File, Edit, View and Help sit on the left of the title bar. Alt on its own or F10 focuses them, Alt+F, E, V or H opens one, and the arrow keys, Enter and Escape move through them. The shortcuts work on the start screen too, except for items that need a Project. In focus mode the menus are hidden, Alt and F10 do nothing, and the shortcuts still work. Empty Trash asks in a dialog inside the window, with focus on Cancel.
- Binder: add Documents and folders, rename them, drag to reorder, move them to the Trash, put them back and empty the Trash into the system trash. Drag the edge to resize the Binder, or hide it. Renaming or moving a Document updates the links to it.
- Editor: live preview of Markdown, including headings, emphasis, underline, highlight, quotes, lists, scene breaks, links between Documents and images in the Project. Frontmatter folds into a Properties pill. Markdown that Lazuli does not render yet is kept as written.
- Formatting shortcuts for inline marks, headings, quotes, lists, scene breaks and links. Help > Keyboard Shortcuts lists them.
- Find and replace in the open Document.
- Word count and save state in the status bar.
- Auto-save, and Save with Ctrl+S. If a save fails, you can retry, save a copy, keep editing or close anyway.
- Changes made in other apps, such as Obsidian, show up in the open Project. If they overlap with your own edits, you choose which to keep, and Lazuli keeps a snapshot of the other.
- Lazuli reopens your Projects where you left them: the open Document, cursor, scroll position, expanded folders, window size and Binder width.
- Focus mode (View > Focus mode or F11, Esc leaves): full screen with only your text and a faint word count. The title bar and its menus are hidden, and they return when you leave.
- System, light and dark themes, and zoom.
- Spellcheck with your system's dictionaries, and input methods such as fcitx5. After a Mozc commit, Ctrl+Backspace turns the word back into an open composition, shown once, in the editor and in the Name, rename, Find and Replace with fields.
