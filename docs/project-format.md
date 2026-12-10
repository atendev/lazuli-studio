# Lazuli project format

This page says what is on disk in a Lazuli Project, format version 1. Decided in the Project format ticket (`.plan/maps/alpha-planning/tickets/004-project-format.md`), 2026-12-09. The reason ids live in `.lazuli/` is in `docs/adr/0003-item-ids-in-lazuli-folder.md`. The text inside each Document follows `docs/markdown-dialect.md`. Obsidian evidence: `.plan/maps/alpha-planning/assets/003-obsidian-conventions.md` and `.plan/maps/alpha-planning/assets/011-obsidian-behaviour.md`.

## Ground rules

1. **Files are the truth for what exists. `.lazuli/` is the truth for order, ids and Lazuli-only data.** Lazuli never assumes a file exists because `binder.json` lists it.
2. **Writer-facing data per Document goes in its frontmatter. App data and history go in `.lazuli/`.** Obsidian can't see `.lazuli/` and never writes to it (check 1 in the behaviour check).
3. **Nothing in the writer's files that the writer didn't ask for.** No ids, no order numbers, no empty properties.
4. **Keep what Lazuli doesn't understand.** Unknown frontmatter keys, unknown JSON keys and unknown files under `.lazuli/` survive every write.
5. **Obsidian may rewrite any Markdown file at any time.** Its Properties panel rewrites the whole frontmatter block (comments dropped, flow lists turned into block lists, quoting normalized). Lazuli's format must survive that, so nothing Lazuli depends on lives in YAML comments or formatting.

## Folder layout

```
My Novel/                         ← the Project; the folder name is the project name
  Manuscript/
    Part 1/                       ← a Folder
      Part 1.md                   ← the Folder's own text (optional)
      Chapter 1.md                ← a Document
      Chapter 2.md
    Epilogue.md
  Research/
    Paris.md
    Attachments/                  ← created on the first pasted image; an ordinary Folder
      Pasted image 20261209143005.png
    map.pdf                       ← an Item that is not a Document
  Trash/
    Old opening.md
  .lazuli/
    project.json                  ← marker, format version, label and status lists
    binder.json                   ← binder tree, Trash origins, missing Items
    index.json                    ← content hashes; a cache, safe to delete
    .gitignore                    ← lists index.json
    notes/
      01JF8Q2M3XKQ7V4S9T6W0YB1CD.md   ← Document notes, named by Item id
```

- **Marker.** A folder is a Project when it holds `.lazuli/project.json`. Open refuses any other folder with the "not a Lazuli project" dialog. v0.1.0 does not turn a plain folder into a Project.
- **Sections.** `Manuscript/`, `Research/` and `Trash/` sit at the project root with these fixed English names. They appear in the binder in that order. A section folder has no text of its own. A missing section folder is recreated empty, and the Items Lazuli knew in it become missing Items.
- **Root files.** Files and folders at the project root outside the three sections and `.lazuli/` (a README, a note Obsidian made at the root) are never shown, moved or changed.
- **Skipped names.** Every file or folder whose name starts with a dot is skipped, including `.obsidian/`, `.git/` and `.DS_Store`.
- **Per-machine state** (restore state and the list of open Projects) is not in the Project. See [App state](#app-state-outside-the-project).

## Items on disk

| Item | On disk | Binder title |
|---|---|---|
| Document | a `.md` file | the file name without `.md` |
| Folder | a directory | the directory name |
| Folder text | `<Folder>/<Folder name>.md`, inside the Folder | (belongs to the Folder; not listed as a child) |
| Image | a file with an image extension Obsidian shows (avif, bmp, gif, jpeg, jpg, png, svg, webp) | the full file name |
| PDF | a `.pdf` file | the full file name |
| Other file | any other file | the full file name |

- **Title is the file name.** Renaming an Item in the binder renames its file or directory. Lazuli updates links to it inside the Project, as the dialect's rename rule says. There are no number prefixes: order lives only in `binder.json`.
- **Blocked names.** Rename, New and Move refuse a name that contains `\ / : * ? " < > | [ ] # ^`, starts with a dot, ends with a space or a period, is empty, is a Windows device name (`CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9`, `LPT1` to `LPT9`, with or without an extension), matches a sibling's name when case is ignored, or names a Document after the Folder it sits in (`Part 1/Part 1.md` is reserved for the Folder's text). Renaming a Folder to the name of one of its own child Documents is refused for the same reason. Both Folder-text checks ignore case, like the sibling check, and neither applies directly inside a section folder, which has no text. v0.1.0 ships on Linux only, but a Project can travel to Windows through git or a sync tool, so every name must be valid there. The inline rename field says which character or clash is the problem.
- **New Documents** are named `Untitled`, then `Untitled 2`, `Untitled 3` and so on within their Folder.
- **Folder text.** A Folder's text and metadata live in the same-name `.md` file inside it. The file is created the first time the writer types in the Folder or sets one of its frontmatter keys. Renaming the Folder in Lazuli renames both the directory and that file. If the Folder is renamed outside Lazuli so the names no longer match, the old file becomes an ordinary child Document. A same-name file that appears from outside, in a Folder that had no text, becomes that Folder's text. If the Folder's text file is deleted outside Lazuli, the Folder keeps its id, place, children and Document notes, and loses its text and the frontmatter keys that lived in that file; nothing is marked missing. In a section folder, a same-name file such as `Manuscript/Manuscript.md` is an ordinary Document.
- **Children of Documents.** On disk only Folders have children. A Scrivener document with subdocuments imports as a Folder with text. Whether the binder lets the writer drop an Item onto a Document, turning it into a Folder with text, is up to the binder feature work.
- **Pasted images.** An image pasted or dropped into a Document's text is saved as `Research/Attachments/Pasted image YYYYMMDDHHMMSS.<ext>`, local time, with ` 2`, ` 3` added on a clash. It is written into the text as `![[Pasted image YYYYMMDDHHMMSS.png]]`, using the shortest unique path ending as the dialect says. `Research/Attachments/` is an ordinary Folder that is created on the first paste, and its images are Items the writer can rename, move and trash.
- **New files Lazuli writes** are UTF-8 without a byte order mark, with LF line endings and a final newline. Existing files keep their own line endings.

## Frontmatter

Lazuli owns these flat keys, each with an Obsidian property type:

| Key | Obsidian type | Meaning | Default when absent |
|---|---|---|---|
| `synopsis` | Text | One-line summary of the Item | none |
| `label` | Text | Label name, from the project's label list | none |
| `status` | Text | Status name, from the project's status list | none |
| `keywords` | List | Free-text keywords; spaces allowed | none |
| `compile` | Checkbox | Include in compile | `true` |

Rules:

- **Only non-default values are written.** A new Document has no frontmatter. Lazuli adds a key when the writer sets it, and removes the key when the writer sets it back to the default. When the block becomes empty, Lazuli removes the `---` lines too.
- **Line edits only.** Lazuli changes only the lines of the key it is setting. A new key goes at the end of the block. Other keys, comments, quoting and order stay byte for byte. (Obsidian's own Properties edits normalize the whole block; Lazuli reads either form.)
- **Plain names.** Keys are not prefixed. If a vault already uses one of these names with another type, Lazuli shows the value as found and leaves its lines alone. If the writer edits that field in Lazuli, Lazuli replaces the value with one of its own type.
- **Reading.** `synopsis` also reads a multi-line YAML block scalar and shows it with its line breaks; Lazuli writes a single line. `keywords` also reads a single text value as one keyword. `compile` reads `true` and `false`; any other value is shown as found and treated as `true` until the writer sets it.
- **Label and status are stored by name.** Renaming a label or status in the project list rewrites that key in every Document that uses it. A name that isn't in the list is still shown, marked as not in the list.
- **Keywords are not Obsidian tags.** `tags` is an unknown key to Lazuli and is kept as written.
- **Unknown keys are kept verbatim**, including nested ones.
- **Only Markdown carries frontmatter.** Documents and Folders with text have these keys. Images, PDFs and other files have no frontmatter, so in format 1 they carry no synopsis, label, status, keywords or compile flag. They can still have Document notes.
- **Dates.** Created and modified dates come from the file system. Lazuli writes no date keys.

## `.lazuli/project.json`

```json
{
  "format": 1,
  "labels": [
    { "name": "Mara", "color": "blue" },
    { "name": "Theo", "color": null }
  ],
  "statuses": [
    { "name": "To do" },
    { "name": "First draft" },
    { "name": "Done" }
  ]
}
```

- `format` is one integer. It goes up only for a change that an older Lazuli would misread. New keys and new files never bump it.
- `color` is a Palette colour name (`red`, `orange`, `yellow`, `green`, `blue`, `purple`) or `null` for none. The list order is the order shown in menus.
- The starting lists for the blank template are up to the v0.1.0 feature scope work. Empty lists are valid.

## `.lazuli/binder.json`

```json
{
  "manuscript": [
    {
      "id": "01JF8Q2M3XKQ7V4S9T6W0YB1CD",
      "name": "Part 1",
      "children": [
        { "id": "01JF8Q2N5R2H8M1E4ZK9C7QX3A", "name": "Chapter 1.md" },
        { "id": "01JF8Q2P0B6Y3D5N8W2T4VJ1KE", "name": "Chapter 2.md" }
      ]
    },
    { "id": "01JF8Q2Q7G1C9X4R6M3P8ZW5TB", "name": "Epilogue.md" }
  ],
  "research": [
    { "id": "01JF8Q2R2K5T7W9B1N3D6YH8QF", "name": "Paris.md" }
  ],
  "trash": [
    {
      "id": "01JF8Q2S4M8V2Q6E9C1X5RT7NA",
      "name": "Old opening.md",
      "origin": { "section": "manuscript", "parent": "manuscript", "index": 0, "name": "Old opening.md" }
    }
  ],
  "missing": [
    {
      "id": "01JF8Q2T9D3H5K7N1W4B6ZQ2YC",
      "path": "Manuscript/Part 1/Chapter 3.md",
      "parent": "01JF8Q2M3XKQ7V4S9T6W0YB1CD",
      "index": 2
    }
  ]
}
```

- **Tree.** Each section is an ordered list of nodes. A node has an `id` and its on-disk `name`, extension included. A Folder node has `children`, which may be empty; a node without `children` is a file. Paths are built from the names, so `binder.json` never stores a path for a live Item.
- **Ids** are ULIDs, given the first time Lazuli sees an Item and never reused. The Folder text file has no id of its own; it belongs to its Folder.
- **Trash origin.** A top-level Trash node records where it came from: its section, the parent's id (or the section name when it sat at the section's top level), its index there, and its name before any clash rename. Put back returns it to that place, or to the end of its section if that parent is gone, and restores the old name if it is free.
- **Missing Items** keep their id, last path, parent and index. See [Outside changes](#outside-changes).

## `.lazuli/index.json` and `.lazuli/notes/`

- `index.json` maps each Item id to the SHA-256 of the file bytes Lazuli last read or wrote. It exists only to recognise renames and moves made while Lazuli was closed. It is a cache: if it is missing or damaged, Lazuli rebuilds it, and only rename matching for that open is lost. New project writes `.lazuli/.gitignore` with `index.json` in it.
- `notes/<id>.md` holds an Item's Document notes as Markdown, in the same dialect as Documents. The file exists only when the notes are not empty. Notes are not Documents and are not in the binder. Obsidian can't see them.

## Outside changes

Lazuli reconciles the disk with `binder.json` when it opens a Project and when the file watcher reports a change while it is open. It writes `binder.json` only when something changed. The steps run in this order, and each step only sees what earlier steps left unmatched. A "vanished Item" is an Item in `missing` or a binder node whose path no longer exists.

1. **Same path.** A disk entry whose path matches a binder node keeps that node.
2. **Rename seen live.** While the Project is open, a watcher rename or move event carries the Item's id, place and notes to the new path. In a new Folder, the Item goes at the end.
3. **Returning file.** A new file at the path of a missing Item takes that Item's id, place and notes back, whatever its content.
4. **Rename while closed.** A new, non-empty file whose bytes hash to the same value as exactly one vanished Item's last hash, with no other new file sharing that hash, takes that Item's id, place and notes. If the rename moved it to another Folder, it goes at the end of that Folder. Only Documents and other files are matched this way; a Folder's text hash is used only to know the Folder had text.
5. **Folder renamed while closed.** A new directory takes a vanished Folder's id, place and notes when at least one of its files matched an Item of that Folder in step 4 and none matched an Item of any other vanished Folder. Its matched children keep their old order.
6. **New file or directory.** Anything still unmatched gets a new id and is appended to the end of its Folder. Several new entries in one Folder are appended in name order.
7. **Vanished empty Folder.** git and sync tools drop empty directories, so a Folder node with no children and no text whose directory is gone is recreated, not marked missing.
8. **Vanished Item.** Any other binder node whose file or directory is gone leaves the binder and joins `missing`. Its notes file stays. Nothing is deleted automatically in v0.1.0.
9. **Outside edits** to a Document's text or frontmatter don't change `binder.json`. Lazuli updates that file's hash in `index.json` the next time it reads the file. How the editor handles an edit to an open Document is the core architecture's job.

A file renamed and edited while Lazuli was closed doesn't match in step 4. Any byte change counts as an edit, including Obsidian rewriting the frontmatter after a Properties change. It comes back as a new Item at the end of its Folder, and the old entry becomes missing with its notes.

## Trash

- **Move to Trash** moves the file or directory to the top level of `Trash/`, with its children, and records its origin. A name clash in `Trash/` adds ` 2`, ` 3` and so on, and links to it are updated.
- **Links.** An Item in Trash is still a file in the Project, so links to it keep resolving, in Lazuli and in Obsidian. Moving it to Trash does not change links except for a clash rename.
- **Put back** follows the origin, as above.
- **Empty Trash** moves every file under `Trash/` and the notes files of those Items to the system trash (freedesktop Trash on Linux, the Recycle Bin on Windows, the Trash on macOS), then drops their ids from `binder.json` and `index.json`. Links to those Items are left as written and show as missing links.

## Writes

- Every file Lazuli writes is written atomically: Documents, Folder text, `notes/<id>.md`, and the JSON files.
- `project.json`, `binder.json` and `index.json` are written atomically (temp file, fsync, rename, then fsync the folder, as the Tauri platform research found), pretty-printed with two-space indent, with keys in a fixed order and a final newline, so git diffs stay small.
- Lazuli keeps any JSON keys it doesn't understand, where they were, on every rewrite, and never removes files under `.lazuli/` that it doesn't own.

## App state (outside the Project)

Restore state belongs to one machine, so it never goes in the Project, where git or a sync tool would carry it to another machine. It lives in one file, `state.json`, in Lazuli's app data folder (the Tauri app data directory for the platform), written atomically like the files in `.lazuli/`.

```json
{
  "version": 1,
  "openProjects": [
    "/home/sam/Writing/My Novel",
    "/home/sam/Writing/Short Stories"
  ],
  "recentProjects": [
    "/home/sam/Writing/Short Stories",
    "/home/sam/Writing/My Novel"
  ],
  "prefs": { "theme": "system", "zoom": 1.0 },
  "projects": {
    "/home/sam/Writing/My Novel": {
      "openItem": "01JF8Q2N5R2H8M1E4ZK9C7QX3A",
      "cursor": 1834,
      "scroll": 1210,
      "expanded": ["01JF8Q2M3XKQ7V4S9T6W0YB1CD"],
      "window": { "width": 1280, "height": 820 },
      "binderWidth": 260
    }
  }
}
```

- **`openProjects`** lists the absolute paths of the Projects whose windows were open when Lazuli last quit, in the order they were opened. Opening a Project adds it; closing its window removes it, except when the window closes because Lazuli is quitting. Launch reopens each path in this list. A path that fails to reopen shows the Open failed dialog and is dropped from the list.
- **`projects`** holds restore state per Project, keyed by the Project's absolute path. The open Document and the expanded Folders are stored by Item id, so they survive renames and moves inside the Project. An expanded section is stored by its section name (`manuscript`, `research`, `trash`), as in a Trash origin. `cursor` is an offset in UTF-16 code units into the whole file, frontmatter included, which is how the editor counts positions. `scroll` is in pixels; both are clamped to the text when they no longer fit. An id that no longer resolves is skipped, and the Project opens with nothing selected.
- **Moved Projects.** State is keyed by path, so a Project moved or renamed on disk opens with no restore state. Its old entry is dropped when its path no longer holds a Project.
- **Damaged or missing file.** Lazuli starts with an empty state: the start screen shows, and each Project opens with default layout. Unknown keys are kept, as in `.lazuli/`.
- **`recentProjects`** lists up to 10 Project paths, newest first. **`prefs`** holds `theme` (`system`, `light` or `dark`) and `zoom` (a factor from 0.5 to 3.0, 1.0 is actual size).
- Anything else the app saves per machine goes in this file or next to it as later features need. None of it affects the Project format.

## Versions

- A Project whose `format` is newer than the app knows is refused with the Open failed dialog, and nothing is written.
- A Project with an older `format` is upgraded on open: Lazuli first copies `.lazuli/` (without earlier backups) to `.lazuli/backup-v<old format>/`, then upgrades in place.
- A damaged `project.json`, or a missing or damaged `binder.json`, is refused with the Open failed dialog. Rebuilding a binder from the folders is not in v0.1.0.
- Nothing else in `.lazuli/` blocks opening. A missing or damaged `index.json` is rebuilt. A notes file that can't be read as UTF-8 text is left untouched, and the Item's notes show as unreadable until the file is fixed.

## Room for later

New features add keys and files without bumping `format`:

| Feature | Where it goes |
|---|---|
| Document word or character target | frontmatter `target` (Number) |
| Project and session targets | `project.json` `targets` |
| Custom metadata fields | plain frontmatter keys, declared with their type in `project.json` `metadata` |
| Keyword colours | `project.json` `keywords` |
| Section display names | `project.json` `sections` (folders keep their fixed names) |
| Snapshots | `.lazuli/snapshots/<id>/<timestamp>.md` |
| Collections | `.lazuli/collections.json`, lists of Item ids |
| Compile settings | `.lazuli/compile/` |
| Writing history (daily counts) | `.lazuli/history.json` |
| Metadata for images, PDFs and other files | `.lazuli/meta/<id>.json` |
| Missing Items list (restore or forget) | UI over the existing `missing` list |

Snapshots, like Document notes, are Markdown under `.lazuli/` but are not Documents: they are history and side notes that belong to an Item, kept out of Obsidian's file list, search and graph on purpose. The "no Documents under `.lazuli/`" rule is about the writer's Documents, which always live in the sections.

## Left to other work

- Two Lazuli windows or machines editing one Project, file locks, sync tools' conflicted copies of `binder.json`, and how the editor handles an outside edit to an open Document: decided in `docs/core-architecture.md`. It adds two files under `.lazuli/` without bumping `format`: `rename-journal.json` while a rename's link rewrites run, and automatic snapshots with `snapshots/<id>/snapshots.json`.
- The starting label and status lists, and which binder actions ship: the v0.1.0 feature scope ticket.
- How the Scrivener importer maps titles with blocked characters, multi-paragraph synopses, and Scrivener's label colours and custom metadata: the importer work for v0.2.0.
