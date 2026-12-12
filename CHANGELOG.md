# Changelog

All notable changes to Lazuli are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-12

The first release: a writing app for Linux that keeps each Project as plain Markdown files in a folder.

### Added

- Projects: New Project creates a folder with Manuscript, Research and Trash. Open Project and Open Recent open others, each in its own window.
- Binder: add Documents and folders, rename them, drag to reorder, move them to the Trash, put them back and empty the Trash into the system trash. Drag the edge to resize the Binder, or hide it. Renaming or moving a Document updates the links to it.
- Editor: live preview of Markdown, including headings, emphasis, underline, highlight, quotes, lists, scene breaks, links between Documents and images in the Project. Frontmatter folds into a Properties pill. Markdown that Lazuli does not render yet is kept as written.
- Formatting shortcuts for inline marks, headings, quotes, lists, scene breaks and links. Help > Keyboard Shortcuts lists them.
- Find and replace in the open Document.
- Word count and save state in the status bar.
- Auto-save, and Save with Ctrl+S. If a save fails, you can retry, save a copy, keep editing or close anyway.
- Changes made in other apps, such as Obsidian, show up in the open Project. If they overlap with your own edits, you choose which to keep, and Lazuli keeps a snapshot of the other.
- Lazuli reopens your Projects where you left them: the open Document, cursor, scroll position, expanded folders, window size and Binder width.
- Focus mode (View > Focus mode or F11, Esc leaves): full screen with only your text and a faint word count.
- System, light and dark themes, and zoom.
- Spellcheck with your system's dictionaries, and input methods such as fcitx5.
