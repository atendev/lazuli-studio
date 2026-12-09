# Open questions

## Visual

- **Label colors.** Scrivener-style labels need about 8 distinguishable hues that pass 3:1 as a strip or dot in both themes, without competing with lazuli blue. Decide the set and whether users can pick custom colors.
- **App icon.** Not started. It should work at 16px in the dock and taskbar.
- **Wordmark.** Whether "Lazuli" gets a custom wordmark or is set in Inter.
- **Obsidian vault badge.** A small mark for linked vault items in the binder that doesn't copy Obsidian's logo.

## Product

- **Editor engine.** The editor choice (ProseMirror, Lexical, CodeMirror 6, or a Rust-side engine) affects how selection, spelling underlines and scrivenings view can be styled.
- **Markdown visibility.** Whether the default editor hides Markdown syntax, shows it dimmed, or offers both modes.
- **Native title bar.** Whether to use Tauri's custom title bar with the project name, or the OS title bar.
- **Font picker.** Whether to list all installed fonts or a curated set plus "other".

## Process

- **Figma or code first.** Whether the design system also lives in a design file, or only in `tokens.css` and these notes.
- **High contrast theme.** Whether to add a third theme for low-vision users, or rely on the OS high contrast mode.
