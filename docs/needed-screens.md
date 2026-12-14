# Needed screens

This is the running list of screens and dialogs to design while the backend gets built. The planning map in `.plan/maps/` adds rows as decisions land. Every screen gets a light version and a dark version, with the light row on top and the dark row below.

Status values: `done`, `in progress`, `needed`, `later`.

The Release column says which build first needs the screen. A `?` means a ticket still has to confirm it. The Build ticket column names the ticket on `.plan/maps/alpha-build/` that designs and builds the screen (`-` means none: later screens, and the finished editor prototypes). `later` means after v0.1.0, with no version chosen yet. What the v0.1.0 app window ships is in `docs/v010-scope.md`.

## Designed

| Screen | Release | Canvas file | Status |
|---|---|---|---|
| App window, full (custom title bar with Compile, binder with word counts, view tabs, inspector, status bar with session words and target) | later | `AppWindow.dc.html`, `AppWindowDark.dc.html` | done |
| Corkboard | later | `Corkboard.dc.html`, `CorkboardDark.dc.html` | done |
| Outline | later | `Outline.dc.html`, `OutlineDark.dc.html` | done |
| Focus mode, full (footer with session words) | later | `FocusMode.dc.html`, `FocusModeDark.dc.html` | done |

The full app window and focus mode designs are the later target. v0.1.0 needs the cut-down versions listed below. The full app window design also shows Obsidian vault parts (vault link rows in the binder, linked vault notes in the inspector, vault sync state in the status bar). Those are out of scope, not later, and come out when the design is next revised.

## To design

| Screen | Release | Build ticket | Why it is needed | Spec source | Status |
|---|---|---|---|---|---|
| App window, v0.1.0 (own title bar with menus, Project name and window controls, binder with icon and title rows, binder resized and hidden, breadcrumb above one editor pane, no view tabs, no inspector, status bar with Document words and save state) | v0.1.0 | 015 (title bar in 061, menus in 062) | The v0.1.0 window is a cut-down version of the full design. | `docs/v010-scope.md` | done (`.plan/maps/alpha-build/assets/015-screens-mock.html`, option A, approved 2026-12-10; title bar and menus in `.plan/maps/alpha-build/assets/060-screens-mock.html`, option A, approved 2026-12-13) |
| Focus mode, v0.1.0 (Esc hint that fades, faint footer with the Document word count only) | v0.1.0 | 025 | v0.1.0 ships basic focus mode without session words. | `docs/v010-scope.md` | done (`.plan/maps/alpha-build/assets/025-screens-mock.html`, light and dark, chosen in auto mode and not yet reviewed by the user) |
| Find and replace bar (themed CodeMirror search panel: find, replace, match case, next, previous, replace all) | v0.1.0 | 022 | v0.1.0 finds and replaces in the open Document. | `docs/v010-scope.md` | done (`.plan/maps/alpha-build/assets/022-screens-mock.html`, option B, approved 2026-12-10) |
| About dialog (name, version, licence) | v0.1.0 | 015 (title bar in 061) | Help > About Lazuli. | `docs/v010-scope.md` | done (`.plan/maps/alpha-build/assets/015-screens-mock.html`, option A, approved 2026-12-10; title bar in `.plan/maps/alpha-build/assets/060-screens-mock.html`, option A, approved 2026-12-13) |
| Start screen (recent projects, New project, Open project) | v0.1.0 | 015 (title bar in 061, menus in 062) | The first window when no project is open. | PRJ-L | done (`.plan/maps/alpha-build/assets/015-screens-mock.html`, option A, approved 2026-12-10; title bar and menus in `.plan/maps/alpha-build/assets/060-screens-mock.html`, option A, approved 2026-12-13) |
| New project dialog (name, location, blank template) | v0.1.0 | 015 | v0.1.0 creates projects from one blank template. | ADR 0001 | done (`.plan/maps/alpha-build/assets/015-screens-mock.html`, option A, approved 2026-12-10) |
| Open failed dialog (not a Lazuli project because there is no `.lazuli/project.json`, damaged `project.json` or `binder.json`, newer format version) | v0.1.0 | 015 | Opening can fail, and the writer needs to know why. | `docs/project-format.md` | done (`.plan/maps/alpha-build/assets/015-screens-mock.html`, option A, approved 2026-12-10) |
| Editor empty states (nothing selected, a folder selected, a missing Document with Recreate file, a file type the editor can't show) | v0.1.0 | 017 (Recreate file action in 023) | The editor has to show something for every binder selection. | BND, EDT-B | done (`.plan/maps/alpha-build/assets/017-screens-mock.html`, option A, approved 2026-12-10; the missing-Document state is built in 023) |
| Binder item icons (Manuscript, Research, Trash, document, folder, image, PDF, other file) | v0.1.0 | 016 | The binder shows every item type a project holds. | BND | done (`.plan/maps/alpha-build/assets/016-screens-mock.html`, approved 2026-12-10) |
| Binder actions (new item, inline rename with a hint for blocked characters and case clashes, drag to reorder, context menu, move to Trash, put back from Trash) | v0.1.0 | 016 | v0.1.0 edits the binder. Titles are file names, so some characters are blocked. | BND, `docs/project-format.md` | done (`.plan/maps/alpha-build/assets/016-screens-mock.html`, approved 2026-12-10) |
| Empty Trash confirmation | v0.1.0 | 016 (in-app dialog in 062) | Emptying the Trash moves its files to the system trash. | BND, `docs/project-format.md` | done (`.plan/maps/alpha-build/assets/016-screens-mock.html`, approved 2026-12-10; now an in-app dialog, drawn in `.plan/maps/alpha-build/assets/060-screens-mock.html` 2026-12-13 and not yet user-reviewed) |
| Save failed dialog (Retry, Save a copy…; on close or quit also Close anyway) | v0.1.0 | 024 | A failed write must be reported without losing the original. | PRJ-L.6, `docs/core-architecture.md` | done (`.plan/maps/alpha-build/assets/024-screens-mock.html`, three states, designed in auto mode 2026-12-11 and not yet user-reviewed) |
| Keyboard Shortcuts window (Help menu; formatting shortcuts grouped Inline, Blocks, Lists as key caps, Ctrl on Windows and Linux, ⌘ ⌥ ⇧ on macOS; Escape closes) | v0.1.0 | 046 (title bar in 061) | Formatting is keyboard only, so the keys need an in-app home. | `docs/formatting-shortcuts.md` | done (`.plan/maps/alpha-build/assets/046-screens-mock.html`, designed in auto mode 2026-12-11 and not yet user-reviewed; title bar in `.plan/maps/alpha-build/assets/060-screens-mock.html`, option A, approved 2026-12-13) |
| File changed outside Lazuli (Keep mine, Use the outside version; compare view later; only when edits overlap, clean merges and clean reloads are silent) | v0.1.0 | 023 | Obsidian can edit the same file at any time. | `docs/core-architecture.md` | done (`.plan/maps/alpha-build/assets/023-screens-mock.html`, option A, approved 2026-12-10) |
| Editor live preview (how each v0.1.0 feature looks rendered, and with its Markdown marks shown at the cursor: headings, emphasis, underline, block quote, lists, scene break, highlight, Document link, missing link, external link, image, Properties pill; the kept forms shown as source: a coloured highlight with its emoji, a Comment anchor with its `%%note%%`, a task item with `[ ]`, a callout, a footnote; source blocks for a table and a multi-line `%%` block; the hover hint on a kept span) | v0.1.0 | 018, 019 | The Markdown dialect and the Live preview scope ticket fix what v0.1.0 renders and how it looks. A light and dark mock was approved on 2026-12-09: `.plan/maps/alpha-planning/assets/014-live-preview-mock.html`. | `docs/markdown-dialect.md`, `design-system/components.md` | done (mock approved 2026-12-10: headings 600, code chip and panel, YAML source panel) |
| Comments and Annotations (margin comments, inline Annotations, colour tag) | later | - | The dialect stores both; the editor renders them after v0.1.0. | `docs/markdown-dialect.md`, ANN | later |
| Palette picker (highlight and note colours, light and dark swatches) | later | - | Coloured highlights and note colours come after v0.1.0. | `docs/markdown-dialect.md` | later |
| Footnotes (inline footnote marker and its popover or margin view) | later | - | Footnotes are kept but not rendered in v0.1.0. | `docs/markdown-dialect.md`, ANN | later |
| Editor prototypes (two or more ways of writing Markdown) | v0.1.0 | - | The editor feel prototype ticket builds throwaway versions to compare. No polished design needed yet. | Editor ticket | later |
| Import from Scrivener (pick `.scriv`, progress, import report) | v0.2.0 | - | The importer is v0.2.0. | IMP, ADR 0001 | later |
| Inspector (synopsis, metadata, notes, snapshots) | later | - | Inspector is later; the full app window design already shows it. Linked vault notes are out. | `docs/v010-scope.md` | later |
| Scrivenings view (several Documents as one scroll) | later | - | Scrivenings is later. | `docs/v010-scope.md` | later |
| Split editor (two panes) | later | - | The split editor is later. | `docs/v010-scope.md` | later |
| Command palette (documents and commands) | later | - | The palette is later. The Components canvas covers the component; the vault notes group is out. | `docs/v010-scope.md` | later |
| Settings window (theme, editor font and text size) | later | - | v0.1.0 sets theme and zoom from the View menu only. | `docs/v010-scope.md` | later |
| Project search (results across Documents) | later | - | v0.1.0 searches the open Document only. | `docs/v010-scope.md` | later |
| Missing Items list (files that vanished outside Lazuli: restore or forget) | later | - | The format keeps missing Items with their place and notes; v0.1.0 has no UI for them. | `docs/project-format.md` | later |
| Label and status lists (names, label colours, order) | later | - | Documents store labels and statuses by name from project-wide lists. The inspector is later, so the lists are too. | `docs/project-format.md`, `docs/v010-scope.md` | later |
| Template picker | later | - | Comes after the user's own templates. | | later |
| Close with unsaved changes prompt | later | - | v0.1.0 saves automatically (`docs/core-architecture.md`); a failed save on close shows the Save failed dialog. | PRJ-L | later |

## Notes

- The spec rule IDs point into `docs/scriv-spec/spec/`. Look a rule up in `docs/scriv-spec/spec/INDEX.md`.
