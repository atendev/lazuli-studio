# Lazuli

A desktop app for writing long manuscripts, in the style of Scrivener, that stores its work as Markdown so it can share files with Obsidian.

## Language

**Project**:
One piece of writing and everything gathered for it, stored as a single folder of Markdown files plus a hidden `.lazuli/` folder.
_Avoid_: bundle, vault, workspace

**Vault**:
An Obsidian notes folder. A Project may sit inside a Vault but is never the same thing as one.

**Binder**:
The ordered tree of every Item in a Project, shown in the left panel.
_Avoid_: sidebar, file tree

**Item**:
One node in the Binder: a Document, a Folder, or an attached file such as an image or PDF.

**Document**:
An Item holding text, stored as one Markdown file.
_Avoid_: note, page, file

**Folder**:
An Item that groups other Items. It may hold its own text.

**Missing Item**:
An Item whose file disappeared outside Lazuli. It leaves the Binder but keeps its place and Document notes in case the file returns.
_Avoid_: orphan, deleted item

**Synopsis**:
A one-line summary of an Item, kept with the Item's text.
_Avoid_: summary, description

**Label**:
A name, with an optional Palette colour, from the Project's label list, given to an Item. An Item has at most one.

**Status**:
A name from the Project's status list marking how far along an Item is. An Item has at most one.

**Keywords**:
Free-text words given to an Item. They may contain spaces and are not Obsidian tags.
_Avoid_: tags

**Document notes**:
Free notes about an Item, written beside its text rather than inside it. Hidden from Obsidian.
_Avoid_: notes (alone), inspector notes. An Annotation is inside the text.

**Snapshot**:
A saved earlier version of a Document's text, kept beside the Project's Documents and hidden from Obsidian. In v0.1.0 Lazuli makes them only by itself, to keep the losing text of a conflict or a vanished Document.
_Avoid_: backup, version

**Outside change**:
A change to a Project's files made by anything other than Lazuli while the Project is open, such as Obsidian, git or a sync tool.
_Avoid_: external edit, conflict (a conflict is only an outside change that overlaps unsaved edits)

**Manuscript**:
The Binder section holding the text that becomes the finished work.
_Avoid_: draft (Scrivener's name for it)

**Research**:
The Binder section for reference material that is not part of the Manuscript.

**Trash**:
The Binder section holding Items the writer deleted, until the Trash is emptied.

**Import**:
The one-way conversion of a Scrivener project into a new Project.
_Avoid_: open (Lazuli never opens a Scrivener project in place)

**Template**:
A starting Binder used by New project.

**Annotation**:
A note written inside a Document's text, stored as `%%note%%`. Left out of compile.
_Avoid_: inline note, comment (a Comment is attached to a range)

**Comment**:
A note attached to a range of text in a Document and shown in the margin, stored as `==anchor==%%note%%`.
_Avoid_: linked note, margin note

**Palette**:
Obsidian's six highlight colours (red, orange, yellow, green, blue, purple), each marked by a colour emoji, plus the theme's default. Highlights, Annotations and Comments use it. Each colour has a light and a dark value.

**Scene break**:
A break between scenes inside one Document, stored as `* * *`.
_Avoid_: separator (a compile setting in Scrivener)

**Word count**:
The number of words a reader would see in a Document. Frontmatter, Markdown marks, link targets and the notes of Annotations and Comments do not count; footnote text does.

**Focus mode**:
A full-screen way of writing that hides everything but the open Document's text.
_Avoid_: composition mode (Scrivener's name for it), distraction-free mode

**Inspector**:
The right-hand panel that shows an Item's synopsis, metadata and notes.

**Kept form**:
Markdown that Lazuli keeps byte for byte but does not render in the current version. The editor shows it as source, in small muted mono, with a tooltip on hover.
_Avoid_: unsupported syntax, raw block

## Relationships

- A **Project** has exactly one **Manuscript**, one **Research** section and one **Trash**.
- A **Folder** contains zero or more **Items**.
- An **Item** in the **Trash** remembers where it came from, so it can be put back.
- An **Import** reads one Scrivener project and creates one new **Project**. It never writes to the Scrivener project.

## Flagged ambiguities

- "Scrivenings" (several Documents shown as one continuous text) is a view, not an Item. Its name is still open.
