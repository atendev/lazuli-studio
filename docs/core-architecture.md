# Core architecture (v0.1.0)

Decided in the core architecture ticket (`.plan/maps/alpha-planning/tickets/008-core-architecture.md`) on 2026-12-09. This page says how the Rust core and the UI split the work in v0.1.0: who holds the text, when it saves, how outside edits are handled, the commands and events between them, the core's modules and the CLI harness. The decision record is in `.plan/maps/alpha-planning/assets/008-core-architecture-report.md`.

It builds on `docs/project-format.md` (what is on disk), `docs/markdown-dialect.md` (what is in a Document) and `docs/v010-scope.md` (what the window shows).

## Parts

- **`crates/lazuli-core`** owns every disk read and write. It has no Tauri dependency. It reports what happens through an `EventSink` trait, so the desktop app forwards events to windows and the CLI prints them.
- **`crates/lazuli-cli`** (`lazuli`) drives the core from the command line. Tests use it with assert_cmd, and the kill-mid-save test runs it as a child process.
- **`apps/desktop`** is the Tauri shell: windows, the menu table (drawn in the page on Linux and Windows, native on macOS), dialogs, and thin command wrappers over the core. Commands are typed with a pinned tauri-specta and run on Tauri's async runtime, so the UI thread never waits on disk. On Linux and Windows the windows have no OS decorations and the page draws the title bar (`docs/adr/0004-own-window-chrome.md`). macOS keeps the OS one.
- **The UI** (React, CodeMirror 6) holds the live text, counts words, and decides when to save.

## Who holds the text

- The CodeMirror `EditorState` is the live text. Nothing crosses IPC while the writer types.
- The core keeps, for the open Document of each window, the **base**: the text it last read or wrote and that text's SHA-256 (the hash of the file bytes, the same hash `index.json` stores).
- A save sends the whole text with the base hash. A 10k-word chapter is about 60 KB.
- The UI keeps one `EditorState` per Document opened in the window, so undo history survives switching Documents. Undo history holds only the writer's own edits. Reloads and merges from outside are applied as changes that are not added to history, with the cursor and history mapped through them.
- A cached `EditorState` is always clean. Leaving a Document saves it first, and if that save fails the switch is refused and the Save failed dialog shows, as for a rename. The cache records the hash its text was read or saved at.
- Returning to a cached Document calls `document_open(id)`, which reads the disk and sets a fresh base. If the returned hash differs from the cached hash, the file changed while the Document was not open, and the UI replaces the cached text with the disk text as a reload (out of history, cursor mapped) before the writer can type. So a cached text never pairs with a base it was not read from.

### Encoding envelope

The core owns bytes; the UI only ever sees text with `\n` line breaks.

- The core strips a UTF-8 byte order mark and turns uniform CRLF into LF before sending text, records both for the Document, and puts them back on save. CRLF and BOM files round-trip byte-identical.
- A file with mixed line endings (a lone CR counts as a line ending) is sent with LF. It is written only after a real edit, and then with its most common line ending. This is the one exception to "unchanged lines stay byte-identical".
- The core never adds or removes a final newline.
- A `.md` file that is not valid UTF-8, or is larger than 16 MB, opens in the "can't show" empty state and is never written.

## Saving

- **Auto-save only.** The UI saves 1 s after the last edit. During continuous typing it saves at least every 10 s, even while the 1 s timer keeps restarting.
- It also saves at once on switching Document, window blur, window close, quit, and before any binder action that touches the open Document (rename, move, trash).
- **File > Save** (Ctrl+S) saves at once. It is added to the File menu.
- At most one save per Document is in flight. A save asked for during one waits, and a newer request replaces any waiting one. The base hash makes a repeat harmless, so there are no request ids.
- **Dirty** means the editor text differs from the base text. Undoing back to the saved text makes the Document clean again, and nothing is written. A failed save does not move the base.
- The close with unsaved changes prompt stays later: auto-save makes it unnecessary.

### What a save does

`document_save(id, base_hash, text)` in the core:

1. Reads the file. If it is gone, returns **Missing**.
2. If the disk hash equals the base hash, writes the text (atomically, as `docs/project-format.md` says), moves the base, returns **Saved**.
3. If the disk bytes already equal the text, moves the base and returns **Unchanged**.
4. Otherwise the file changed outside Lazuli. The core runs a three-way line merge of base, editor text and disk text. The frontmatter block is one hunk, so an Obsidian Properties edit never overlaps a body edit. A clean merge is written and returned as **Merged** with the merged text, which the UI applies on top of anything typed since the save was sent.
5. Overlapping changes return **Conflict** with the disk text. Nothing is written. So does any change in the editor over a file that may be half written (see [Detecting them](#detecting-them)).

The UI applies a **Merged** result only if the editor is unchanged since it sent the save. If the writer typed in the meantime, the UI treats the merged text as an outside change to a dirty editor and saves again, which merges once more against the new base.

The base-hash check means a missed watcher event can never cause an overwrite.

### Save state

The status bar shows one of five states. The final wording belongs to the v0.1.0 app window screen design; the working labels are in brackets.

| State | When | Working label |
|---|---|---|
| saved | clean, last save succeeded | "Saved" |
| edited | dirty, save pending | "Edited" |
| saving | a save has taken longer than 300 ms (so it never flickers) | "Saving…" |
| failed | the last save failed; stays until a save succeeds | "Not saved" |
| conflict | the File changed outside Lazuli dialog is open | "Changed outside Lazuli" |

An idle clean Document always shows saved.

### Save failures, closing and quitting

- A failed save sets the failed state and shows the Save failed dialog once, with **Retry** and **Save a copy…** (a file dialog; the core writes the text to the chosen path). Auto-save keeps retrying on its normal schedule. The dialog shows again only after a success followed by a new failure.
- Closing a window or quitting sends `flush_request` to each window. Each window saves its dirty Document and answers `flush_done`. If a save fails, that close or quit stops and the Save failed dialog shows with a third choice, **Close anyway**, which sends the unsaved text with `snapshot_write(id, text, CloseAnyway)` and closes once it succeeds. If `snapshot_write` fails too (Project folder and `rescue/` both unwritable), the window stays open and the dialog drops **Close anyway**, leaving **Retry** and **Save a copy…**. If the Project folder can't be written, the snapshot goes to the app data `rescue/` folder instead.
- On open, the core removes leftover temp files that its own atomic writes left beside their targets.
- There is no crash-recovery journal for typing in v0.1.0. Auto-save bounds the loss to about a second.

## Outside changes

### Detecting them

- One recursive watcher per open Project (`notify-debouncer-full`, 200 ms debounce, which also joins an atomic replace's delete and create). It ignores temp files, everything under `.lazuli/` except `binder.json` and `project.json`, and non-Markdown files except for binder reconcile (new, renamed and vanished entries).
- For each change to a known file, the core re-reads it and compares the SHA-256 with the hash it last read or wrote. Equal means Lazuli's own write, or no change, and is ignored. Lazuli never tells its own writes apart by timing.
- A program that saves in place empties the file and then writes it, and a read can land between the two. The open Document reading as empty is reported only once it has stayed empty for 1 s. A program that writes in several chunks can also be read part way. So a dirty editor's changes never merge with a file that is empty or has lost the base's end: a save then is a Conflict and nothing is written. The file keeps the end if it only added to the base, if its last line with text is the base's, or if only that line was rewritten (the line before it is the same, and the new last line is not the old one cut short). So deleting or shortening the end from outside is a Conflict too. The check cannot see a partial write that passes it, such as a half written append.
- Structural changes (new, renamed, vanished entries) run the reconcile from `docs/project-format.md`. A watcher rename event is step 2.
- If the recursive watcher can't start (the inotify watch limit, or a file system that doesn't support it), the core falls back to `notify`'s PollWatcher every 2 s and logs it.
- Two backstops stay on in every case: the base-hash check in every save, and a re-check of the open Document's hash when its window gains focus.

### An outside edit to the open Document

- **Clean editor:** the core sends `document_changed`, and the UI reloads in place without asking, as Obsidian does. The change is applied as one CodeMirror change from the common prefix and suffix, out of undo history, with the cursor mapped.
- **Dirty editor:** the UI saves at once, and the save's merge step handles it (see [What a save does](#what-a-save-does)).
- A reload or a merge waits while an IME composition or a mouse drag is active, and applies when it ends.
- **Conflict:** the File changed outside Lazuli dialog shows, with two choices:
  - **Keep mine** writes the editor text over the disk.
  - **Use the outside version** reloads the disk text.

  Whichever side loses is written as a snapshot (reason `outside-conflict`), so no text is lost. Auto-save pauses for that Document while the dialog is open. If the file changes again while the dialog is open, the core sends `document_changed` as usual and the UI updates the dialog's outside side in place; dialogs never stack. A compare view is later. The choice runs `document_resolve` with the disk hash the dialog last showed. If the disk changed after that, `document_resolve` writes nothing and returns `Conflict` with the newer disk text, and the dialog updates.

### The open Document moved, renamed or deleted from outside

- **Moved or renamed:** the binder updates (reconcile step 2 or 4), and the editor stays on the Item. Saves go by Item id, so they land at the new path.
- **Deleted:** the Item joins `missing` (reconcile step 8). The core writes the base text as a snapshot (reason `deleted`) and sends `document_missing`. When the editor is dirty, the UI sends its text with `snapshot_write(id, text, Deleted)`. The editor shows a missing-Document empty state with **Recreate file**, which writes the last text back at the old path; reconcile step 3 then returns the Item with its id and place. Lazuli never recreates the file on its own, so it doesn't fight git checkouts or sync tools.
- If the file comes back by itself, it is handled as an outside edit.

### Rename, move and trash with link rewrites

Renaming or moving a Document rewrites links to it in every Document of the Project (`docs/markdown-dialect.md`), and a Trash clash rename does the same. The core does it in this order:

1. The UI pauses auto-save and saves the open Document first (only one Document per Project can be dirty: one window, one pane). If that save fails, the rename is refused.
2. The core writes `.lazuli/rename-journal.json`: old path, new path, and the Documents still to rewrite.
3. It renames on disk and writes `binder.json`.
4. It rewrites each linking Document atomically from its disk text, each with its own hash check, and removes it from the journal as it goes. A Document whose links are already rewritten is skipped, so a re-run is safe. A Document that fails stays in the journal and is reported; the rest go on.
5. It deletes the journal once it is empty, and auto-save resumes.

A journal left by a crash or a failure is finished on the next open, before reconcile. The Project lock is held for the whole operation; other commands to that Project wait, and other Projects don't. If the open Document's own links were rewritten, it gets them as an ordinary outside-change reload.

### Several windows, processes and machines

- **One process.** `tauri-plugin-single-instance` forwards a second launch to the first. A launch with a Project path opens it in a new window, or brings its window forward if it is already open.
- **One window per Project.** The core keeps open Projects in a registry by canonical path, with symlinks resolved.
- **No lock file.** Lock files sync between machines and go stale. Across machines, the base-hash save check and the watcher guard Documents.
- **`binder.json` changed from outside** (a sync tool or another machine) is detected by hash like a Document. The core reloads it and runs reconcile. If it can't be parsed, the core keeps the binder it has in memory and writes it on the next binder change.
- **`project.json` changed from outside** is compared as data with the one in memory, so a reformat or Lazuli's own write is not a change. Different data is reloaded with its unknown keys, and the core sends `project_changed` once. A file with a newer `format`, a lower one, or one that can't be parsed leaves the open Project as it is and sends `project_file_invalid { error }` once per distinct bad file.
- **Sync tools' conflicted copies** (for example `binder.sync-conflict-*.json`) are unknown files under `.lazuli/`: kept and ignored.

### Concurrency inside the core

Each open Project is one `Project` value behind a mutex in the desktop app's state. The watcher's debouncer feeds a channel, and one worker per Project drains it, coalesces queued events per path, and takes the same lock as commands. So a save can't interleave with a reconcile, and every disk write for a Project is serialised. A long hold (the longest is a rename with link rewrites) only delays the worker; events are queued, never dropped. Events caused by Lazuli's own renames resolve as no-ops in reconcile step 1. Reconcile and the watcher never treat anything under `.lazuli/` as a Document.

### Names and case

The core compares names with one fold, Unicode NFC plus case fold, on every OS. `Chapter.md` and `chapter.md` clash everywhere, so a Project moves safely between Linux, macOS and Windows. A file already on disk that differs only in case counts as a clash even when it is not an Item. A case-only rename goes through a temporary name (two renames) and is journaled like any rename, so a crash between the two steps is recovered on open. Link matching follows `docs/markdown-dialect.md`, with the same fold.

### Format versions

The `project` module implements the Versions section of `docs/project-format.md`: a newer `format` is refused and nothing is written; an older one is upgraded on open after the backup copy. The backup leaves out earlier backups and `snapshots/`, and a failed upgrade is rolled back from the backup.

## Snapshots made by the core

v0.1.0 makes snapshots automatically and has no snapshot UI; the snapshots feature comes later and reads the same files.

- A snapshot is `.lazuli/snapshots/<id>/<UTC time as YYYY-MM-DDTHH-MM-SSZ>.md`, holding the exact bytes of that version. Two snapshots in the same second get ` 2`, ` 3` before `.md`.
- `.lazuli/snapshots/<id>/snapshots.json` lists each one as `{ "file", "reason", "created" }`. The reasons are `outside-conflict`, `deleted` and `close-anyway`. The later feature adds titles there.
- The core keeps the 20 newest automatic snapshots per Item and deletes older automatic ones. It never deletes any other file there.
- Snapshots are not git-ignored: they are the writer's history, like notes.
- Empty Trash moves an Item's snapshot folder to the system trash along with its notes.
- A snapshot that can't be written in the Project goes to app data `rescue/<Project folder name>/<id>-<time>.md`.

## Frontmatter

The frontmatter is part of the CodeMirror text, shown collapsed as the Properties pill. Editing it is ordinary text editing, saved like any line. The core never writes frontmatter in v0.1.0: no command sets synopsis, label or status (the inspector is later), and ids never go in frontmatter (ADR 0003). The core's `frontmatter` module only splits the block from the body in v0.1.0. The line-edit writer, and its key-order proptest, land with the inspector.

## Word count

The UI counts words live from the editor's Lezer parse tree, by the rules in `docs/v010-scope.md`. The core gets its own counter later, for the outline and targets. Both must pass one shared fixture set in `fixtures/word-count/` (Markdown files with expected counts), and a parity test runs both from the day the core counter exists.

## Commands and events

Items are addressed by id, never by path. A window is bound to one Project, so Project commands take no path. Every command returns `Result<T, CoreError>`.

`CoreError` is one serde-tagged enum shared with the CLI's JSON output: `NotAProject`, `FormatTooNew`, `Damaged`, `NameBlocked`, `NameTaken`, `NotFound`, `NotText`, `Io { message }`. (A save conflict is a normal result, not an error.)

### Commands (UI → core)

| Group | Command | Returns |
|---|---|---|
| App | `project_create(parent_dir, name)` | ProjectView |
| | `project_open(path)` | ProjectView (binder tree, restore state) |
| | `project_close()` | — (a forced close with no flush; the UI calls it after its own Close) |
| | `recent_projects()` | paths |
| | `prefs_get()` / `prefs_set(theme?, zoom?)` | prefs |
| | `restore_state_set(openItem?, cursor?, scroll?, expanded?, binderWidth?)` | — (the UI sends it debounced, about every 2 s, and on close; the Rust side saves window size) |
| Binder | `binder_get()` | tree |
| | `item_create(parent, index, kind, name)` | Item |
| | `item_rename(id, name)` | |
| | `item_move(id, parent, index)` | |
| | `item_trash(id)` | |
| | `item_put_back(id)` | |
| | `trash_remove(id)` | nothing; one top-level Trash Item goes to the trasher, with its notes and snapshot folder, and the tree is sent (nested or live ids are `NotFound`) |
| | `trash_empty()` | count emptied (the Rust core takes the trasher: the system trash, or a folder in tests and `--trash-dir`) |
| Document | `document_open(id)` | `{ text, hash }` or NotText; sets the base from disk, also when returning to a cached Document |
| | `document_save(id, base_hash, text)` | Saved `{hash}` / Unchanged / Merged `{text, hash}` / Conflict `{disk_text, disk_hash}` / Missing |
| | `document_resolve(id, disk_hash, mine_text, choice: KeepMine \| UseDisk)` | Resolved `{ text, hash }` / Conflict `{disk_text, disk_hash}` when the disk changed after `disk_hash` |
| | `snapshot_write(id, text, reason: CloseAnyway \| Deleted)` | — (snapshot of text only the UI holds; falls back to app data `rescue/`) |
| | `document_recreate(id)` | `{ text, hash }` |
| | `document_close()` | — (the window's open Document closes; opening another Document also drops the old base) |
| | `attachment_add(bytes, ext)` | Project-relative link path (pasted images, if the build map keeps image paste in v0.1.0) |
| | `save_copy(text, dest_path)` | |
| Flush | `flush_done(token, ok)` | — (the window's answer to `flush_request`; `ok: false` stops the close or quit) |

### Events (core or shell → window)

| Event | When |
|---|---|
| `binder_changed { tree }` | after any reconcile or binder action; the whole tree |
| `document_changed { id, text, hash }` | an outside change to the window's open Document; a clean editor reloads, a dirty one saves, an open conflict dialog updates its outside side |
| `document_missing { id }` | the open Document vanished |
| `prefs_changed { theme, zoom }` | to every window, after any window changes them |
| `menu { action }` | a menu item the UI handles: Save, Undo, Redo, Find, Replace, Rename, Move to Trash, New Document, New Folder, Focus mode, Hide Binder, Empty Trash |
| `flush_request { token }` | before a close or quit; the UI saves and answers `flush_done(token, ok)` |
| `project_changed { labels, statuses }` | `project.json` was changed from outside and reloaded; the whole lists |
| `project_file_invalid { error }` | `project.json` was changed from outside to a newer `format` (`FormatTooNew`) or something unusable (`Damaged`); the open Project is untouched |
| `flush_timed_out` | the window gave no `flush_done` within 10 s; the close or quit stopped, and the UI starts the Save failed path |

The shell sends four more events that never touch the core: `new_project_requested { parentDir }` (New Project; the UI asks for the name, with `parentDir` as the starting location (the home folder, or a folder picked first when the OS names no home), then calls `project_create`), `open_failed { failure }` (a Project picked from Open Project or Open Recent would not open; the UI shows the open failed dialog), `project_attached` (the start screen's window now holds a Project; the UI loads it with `window_project`) and `action_failed { error }` (a menu action failed). `menu` reaches the UI as the `MenuChosen` event.

The Rust side handles New Project (it sends the home folder to the UI, with no picker unless the OS names no home), Open Project and Open Recent (native dialogs, then a window), Close Window, Quit, Theme, Zoom and About. Empty Trash is asked in the page's own dialog, which then calls `trash_empty`.

The menu is one table in `menu.rs`. On Linux and Windows the page's title bar draws File, Edit, View and Help from `menu_table`, reads the enabled items, the theme and Open Recent from `menu_state`, and runs every item and shortcut through `menu_invoke`: an item the shell handles runs there, and a `menu:` item comes back as the `menu` event. Cut, Copy and Paste act on the field or editor that had focus before the menu opened. With a dialog open the menus are dimmed and do not open, and focus mode hides them. macOS builds its native menu from the same table, and a test checks the table against `docs/v010-scope.md`.

## Core modules

| Module | Job |
|---|---|
| `project` | create, open, close; `project.json`; format check and upgrade |
| `binder` | the tree, ids, create, rename, move, trash, put back, remove one, empty; Trash origins; Empty Trash also moves the Item's `.lazuli/notes/<id>.md` and snapshot folder to the system trash (v0.1.0 has no notes UI, so nothing else touches notes) |
| `reconcile` | the nine steps for outside changes |
| `index` | the hash cache |
| `document` | read, save with base hash, encoding envelope, resolve, recreate, `save_copy` |
| `attachments` | `attachment_add`: names and writes a pasted file in `Research/Attachments/` (only if the build map keeps image paste) |
| `merge` | three-way line merge with the frontmatter as one hunk |
| `links` | find and rewrite links for rename, move and Trash clash renames |
| `names` | blocked names, clash suffixes |
| `atomic` | temp file, fsync, persist, fsync the folder, clean up leftover temp files |
| `watch` | debounced watcher, hash filter, poll fallback |
| `journal` | the rename journal |
| `snapshots` | automatic snapshots (from the core, and from `snapshot_write`), retention, the `rescue/` fallback |
| `frontmatter` | split the block from the body (writer later) |
| `app_state` | `state.json`: open Projects, restore state, prefs, recent Projects |
| `events` | the `EventSink` trait |
| `error` | `CoreError` |

## CLI harness

`lazuli <command>`. Every command takes `--json`. An Item is named by its Project-relative path or as `id:<ULID>`. Each `CoreError` kind has its own exit code (0 is success, 1 is a usage error), so assert_cmd tests can check failures. CLI tests cover the encoding envelope: `cat` and `save` on CRLF, BOM and mixed-ending files.

| Command | Does |
|---|---|
| `new <dir> <name>` | creates a Project |
| `tree <project>` | opens it, reconciles, prints the binder |
| `add <project> <parent> [name] [--folder] [--index N]` | new Document or Folder (`Untitled` without a name) |
| `rename <project> <item> <name>` | rename with link rewrites |
| `move <project> <item> <parent> [--index N]` | move with link rewrites |
| `trash <project> <item>` / `put-back <project> <item>` / `empty-trash <project>` | Trash |
| `cat <project> <item>` | prints a Document's text and hash |
| `save <project> <item> [--base <hash>]` | saves stdin as the Document's text; prints the save result |
| `snapshot <project> <item> <reason>` | writes stdin as a snapshot with that reason |
| `reconcile <project>` | prints what reconcile changed |
| `watch <project>` | prints events as JSON lines until killed |
| `save-loop <project> <item>` (hidden) | saves alternating texts forever, for the kill-mid-save test |
| `merge <base> <mine> <theirs>` (hidden) | runs the three-way merge on three files |
