# Formatting shortcuts

v0.1.0 has no toolbar and no Format menu, so formatting is keyboard only. `Mod` is Cmd on macOS and Ctrl elsewhere. Every command is an ordinary edit, so Undo takes it back in one step. A command never changes a line outside the selection, and never touches code, math, HTML, tables or frontmatter.

Help > Keyboard Shortcuts opens a window with this list (`apps/desktop/src/ShortcutHelp.tsx`). It reads the same command table, so it cannot drift.

A test (`apps/desktop/src/formatting/shortcuts.test.ts`) keeps this table equal to the commands in `apps/desktop/src/formatting/index.ts`, and checks that no key here equals a menu accelerator in `docs/v010-scope.md`.

## Inline

Select text and press the key to add the mark. Press it on text that already has the mark to take the mark off. With no selection, the key writes an empty pair and puts the caret between; a second press with the caret at the end of the mark steps out of it.

| Command | Shortcut | Writes |
| --- | --- | --- |
| Bold | Mod-b | `**text**` |
| Italic | Mod-i | `*text*` |
| Bold italic | Mod-Alt-b | `***text***` |
| Strikethrough | Mod-Shift-x | `~~text~~` |
| Underline | Mod-u | `<u>text</u>` |
| Inline code | Mod-e | `` `text` `` |
| Highlight | Mod-Shift-h | `==text==` |
| Link | Mod-Alt-k | `[text](address)` |
| Document link | Mod-Shift-k | `[[text]]` |

Underline is always the innermost mark, because Obsidian does not read other marks inside `<u>…</u>`.

## Blocks

These work on every line the selection touches. A heading level pressed on lines that already have it turns them back into paragraphs.

| Command | Shortcut | Writes |
| --- | --- | --- |
| Heading 1 to 6 | Mod-Alt-1 to Mod-Alt-6 | `#` to `######` |
| Paragraph | Mod-Alt-0 | takes the heading marks off |
| Block quote | Mod-Alt-q | `> text` |
| Bullet list | Mod-Shift-8 | `- text` |
| Numbered list | Mod-Shift-7 | `1. text` |
| Scene break | Mod-Alt-Enter | `* * *` with a blank line each side |

## Lists

These keys act inside a list item and do nothing anywhere else.

| Command | Shortcut | What it does |
| --- | --- | --- |
| Enter | Enter | Starts the next item with the same marker; Enter on an empty item ends the list |
| Tab | Tab | Indents the item by the Document's own indentation (2 spaces, 4 spaces or a tab) |
| Shift-Tab | Shift-Tab | Takes one indent off |

Numbers are text in the file. Enter writes the next number and nothing after it is renumbered.

## Binder

These keys act on the selected Item while the Binder has focus. A screen reader hears where the Item went, such as "Beta moved up. Position 1 of 4 in Manuscript."

| Command | Shortcut | What it does |
| --- | --- | --- |
| Move Item up | Alt-ArrowUp | One place earlier among its siblings |
| Move Item down | Alt-ArrowDown | One place later among its siblings |
| Move Item out of its Folder | Alt-ArrowLeft | Lifts it out, right after its parent Folder |
| Move Item into the Folder above | Alt-ArrowRight | Nests it at the end of the Folder above it |

Nothing happens when the move is not possible (the first Item up, the last down, a top-level Item out, no Folder above) or in the Trash.
