# Needed screens

This is the running list of screens and dialogs to design while the backend gets built. The planning map in `.plan/maps/` adds rows as decisions land. Every screen gets a light version and a dark version, with the light row on top and the dark row below.

Status values: `done`, `in progress`, `needed`, `later`.

The Release column says which build first needs the screen. A `?` means a ticket still has to confirm it. The v0.1.0 feature scope ticket settles which panels of the app window (inspector, status bar, focus mode and others) ship in v0.1.0.

## Designed

| Screen | Canvas file | Status |
|---|---|---|
| App window (binder, editor, inspector, status bar) | `AppWindow.dc.html`, `AppWindowDark.dc.html` | done |
| Corkboard | `Corkboard.dc.html`, `CorkboardDark.dc.html` | done |
| Outline | `Outline.dc.html`, `OutlineDark.dc.html` | done |
| Focus mode | `FocusMode.dc.html`, `FocusModeDark.dc.html` | done |

## To design

| Screen | Release | Why it is needed | Spec source | Status |
|---|---|---|---|---|
| Start screen (recent projects, New project, Open project) | v0.1.0 | The first window when no project is open. | PRJ-L | needed |
| New project dialog (name, location, blank template) | v0.1.0 | v0.1.0 creates projects from one blank template. | ADR 0001 | needed |
| Open failed dialog (not a Lazuli project, damaged `.lazuli/` data, newer format version) | v0.1.0 | Opening can fail, and the writer needs to know why. | Format ticket | needed |
| Editor empty states (nothing selected, a folder selected, a file type the editor can't show) | v0.1.0 | The editor has to show something for every binder selection. | BND, EDT-B | needed |
| Binder item icons (Manuscript, Research, Trash, document, folder, image, PDF, other file) | v0.1.0 | The binder shows every item type a project holds. | BND | needed |
| Binder actions (new item, inline rename, drag to reorder, context menu, move to Trash) | v0.1.0 | v0.1.0 edits the binder. | BND | needed |
| Empty Trash confirmation | v0.1.0 | Emptying the Trash deletes files. | BND | needed |
| Save failed dialog | v0.1.0 | A failed write must be reported without losing the original. | PRJ-L.6 | needed |
| File changed outside Lazuli (reload, keep mine, compare) | v0.1.0? | Obsidian can edit the same file. The policy comes from the core architecture ticket. | ADR 0001 | needed |
| Editor live preview (how each v0.1.0 feature looks rendered, and with its Markdown marks shown at the cursor: headings, emphasis, underline, block quote, lists, scene break, highlight, Document link, missing link, image; and the kept forms shown as source: a coloured highlight with its emoji, a Comment anchor with its `%%note%%`, a task item with `[ ]`, a callout) | v0.1.0 | The Markdown dialect fixes what v0.1.0 renders. | `docs/markdown-dialect.md` | needed |
| Comments and Annotations (margin comments, inline Annotations, colour tag) | later | The dialect stores both; the editor renders them after v0.1.0. | `docs/markdown-dialect.md`, ANN | later |
| Palette picker (highlight and note colours, light and dark swatches) | later | Coloured highlights and note colours come after v0.1.0. | `docs/markdown-dialect.md` | later |
| Footnotes (inline footnote marker and its popover or margin view) | later | Footnotes are kept but not rendered in v0.1.0. | `docs/markdown-dialect.md`, ANN | later |
| Editor prototypes (two or more ways of writing Markdown) | v0.1.0 | The editor feel prototype ticket builds throwaway versions to compare. No polished design needed yet. | Editor ticket | later |
| Import from Scrivener (pick `.scriv`, progress, import report) | v0.2.0 | The importer is v0.2.0. | IMP, ADR 0001 | later |
| Template picker | later | Comes after the user's own templates. | | later |
| Close with unsaved changes prompt | later | Depends on the save model. | PRJ-L | later |

## Notes

- The spec rule IDs point into `docs/scriv-spec/spec/`. Look a rule up in `docs/scriv-spec/spec/INDEX.md`.
