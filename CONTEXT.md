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

## Relationships

- A **Project** has exactly one **Manuscript**, one **Research** section and one **Trash**.
- A **Folder** contains zero or more **Items**.
- An **Import** reads one Scrivener project and creates one new **Project**. It never writes to the Scrivener project.

## Flagged ambiguities

- "Scrivenings" (several Documents shown as one continuous text) is a view, not an Item. Its name is still open.
