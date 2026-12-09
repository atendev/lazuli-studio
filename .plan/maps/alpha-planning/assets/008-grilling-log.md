# 008 core architecture: grilling log

Auto mode. Main thread wrote questions with recommendations; a sonnet grilling subagent answered. Three rounds; frontier empty after round 3.

## Round 1 questions

Context: Lazuli v0.1.0, Tauri 2 + React + CodeMirror 6 live preview, Rust `lazuli-core` (no Tauri dependency) + `lazuli-cli` + `apps/desktop`. The core owns every disk read and write. Format: `docs/project-format.md` (binder.json with ULIDs, index.json hash cache, nine-step reconcile, atomic writes with fsync). Scope: `docs/v010-scope.md` (one window per Project, one editor pane, status bar shows save state, "File changed outside Lazuli" dialog is v0.1.0, close-with-unsaved prompt is later unless explicit saves are picked, Save failed dialog is v0.1.0). Testing: core test-first with a CLI harness (assert_cmd) and a kill-mid-save test that runs the CLI in a save loop. Renaming or moving a Document rewrites links to it in every Document of the Project (dialect rule). Obsidian may rewrite any file at any time (in place or atomic replace); its Properties edit rewrites the frontmatter block. Writing must feel seamless; extra backend work is fine.

Q1 Who holds the live Document text while editing?
 a) The UI: the CodeMirror EditorState is the live text. The core keeps only the last text it read or wrote for each open Document (the "base") and its SHA-256. Saves send the whole text.
 b) The core mirrors the text, updated by a delta per transaction over IPC.
 c) The core owns the text; the editor round-trips every keystroke.
 Rec: a. No IPC on the typing path; a 10k-word chapter is ~60 KB per save, trivial. The base copy in the core is what makes merges possible (Q5).

Q2 Save model.
 a) Auto-save only: save 1 s after the last edit, at least every 10 s during continuous typing, and at once on switching Document, window blur, window close, quit, and before any binder action that touches the open Document (rename, move, trash). File > Save (Ctrl+S) also exists and saves at once. No close-with-unsaved prompt (stays later).
 b) Explicit save only, with the close-with-unsaved prompt moved to v0.1.0.
 c) Auto-save plus explicit save with separate "saved" and "auto-saved" states.
 Rec: a. Scrivener and Obsidian both auto-save; Ctrl+S is a reflex for writers and costs nothing.

Q3 What counts as dirty?
 a) The editor text differs from the base text (Undo back to the saved text makes it clean again; no write happens).
 b) Any edit since the last save, even if undone.
 Rec: a. Compare by CodeMirror doc equality only when the doc changed (cheap: length check then string compare, done at the debounce, not per keystroke).

Q4 How are outside changes to Documents detected, and how are Lazuli's own writes told apart?
 a) One recursive `notify-debouncer-full` watcher on the Project root (200 ms debounce). For each event the core re-reads the file and compares its SHA-256 with the hash it last read or wrote; equal means own write or no change and is ignored. Plus two backstops: (i) every save carries the base hash and the core refuses to write if the disk hash differs (optimistic concurrency, so a missed watcher event can never cause an overwrite), (ii) on window focus the core re-checks the open Document's hash.
 b) Watcher only, tagging own writes by a short ignore window after each write.
 Rec: a. Time windows race; hashes don't. The base-hash check in the save is the real guarantee.

Q5 Outside edit to the open Document: policy.
 a) Clean editor: reload in place silently, as Obsidian does (applied as one CodeMirror change from common prefix/suffix, not added to undo history, cursor mapped). Dirty editor: the UI saves at once; the core does a three-way line merge (base, mine, disk). A clean merge is written and applied in the editor silently. Overlapping changes open the "File changed outside Lazuli" dialog with two choices: Keep mine (write mine over the disk) or Use the outside version (reload). Whichever side loses is written as a snapshot to `.lazuli/snapshots/<id>/<timestamp>.md` (the path the format already reserves for snapshots), so nothing is lost and the later snapshots feature can show it. Compare view is later. Auto-save pauses for that Document while the dialog is open.
 b) Always show the dialog when the editor is dirty, no merge.
 c) Last writer wins with no dialog.
 Rec: a. The common real case is an Obsidian Properties edit (frontmatter) while the writer types in the body: disjoint lines, merges cleanly, no interruption. Auto-save keeps the dirty window to about a second, so the dialog is rare.

Q6 The open Document is deleted or moved away from outside.
 a) Moved/renamed (watcher rename, reconcile step 2): the editor follows; saves go by Item id, so they land at the new path. Deleted (reconcile step 8, Item goes to `missing`): the core writes the base text (and the unsaved text, if dirty) as a snapshot, the editor shows the missing-Document empty state, and nothing is recreated. If the file returns (step 3), it is handled as an outside edit.
 b) Deleted: keep the editor open and recreate the file on the next save.
 Rec: a. Recreating would fight git checkouts and sync tools; the snapshot keeps the text safe.

Q7 Which side counts words?
 a) The UI, from the editor's Lezer parse tree, live. The core gets a word counter later (outline, targets); both must pass one shared fixture set `fixtures/word-count/` (Markdown files plus expected counts).
 b) The core, over IPC, debounced.
 c) One Rust counter compiled to WASM for the UI.
 Rec: a. Live updates while typing with no IPC; the parse tree already knows marks, links and `%%` notes. Shared fixtures stop the two from drifting.

Q8 Encoding envelope: line endings and BOM (CodeMirror normalises line breaks to \n, which would break byte-identical saves of CRLF files).
 a) The core strips a UTF-8 BOM and converts uniform CRLF to LF before sending text to the UI, records both per Document, and restores them on save, so CRLF and BOM files round-trip byte-identical. A file with mixed line endings is sent as-is with LF normalisation; it is only written after a real edit, and then with its majority ending (the one stated exception to "unchanged lines stay byte-identical"). A `.md` file that is not valid UTF-8 opens in the "can't show" empty state and is never written.
 b) Let CodeMirror handle line separators via its `lineSeparator` facet per Document.
 Rec: a. One place (the core) owns bytes; the UI only ever sees \n text.

Q9 Concurrency inside the core.
 a) One `Project` value per open Project behind a Mutex in the desktop app's state. Commands and watcher events both take the lock; all file I/O for that Project is serialised. The core emits events through a small `EventSink` trait so it has no Tauri dependency (the CLI prints them as JSON lines).
 b) An actor thread per Project with a message queue.
 Rec: a. Simplest that serialises writes; files are small.

Q10 Several windows, several Lazuli processes, several machines.
 a) One process: `tauri-plugin-single-instance` forwards a second launch to the first. One window per Project inside it (the core keeps a registry by canonical path; opening an open Project focuses its window). No lock file: across machines, the base-hash save check and the watcher already guard Documents. `binder.json` changed from outside (a sync tool or another machine) is detected by hash like a Document: the core reloads it and runs reconcile; if it can't be parsed, the core keeps its in-memory binder and writes it back on the next binder change. Sync tools' conflicted copies (for example `binder.sync-conflict-*.json`) are unknown files under `.lazuli/` and are kept and ignored.
 b) A `.lazuli/lock` file with host and pid, warn when another host holds it.
 Rec: a. Lock files sync and go stale; the files-are-truth reconcile already recovers order.

Q11 Save failures and quitting.
 a) A failed save sets the save state to failed and shows the Save failed dialog once; auto-save keeps retrying on its normal schedule, and the dialog shows again only after a success followed by a new failure. Closing a window or quitting runs a final save of every dirty Document; if one fails, that close or quit is cancelled and the Save failed dialog shows. The core cleans up leftover temp files beside the targets on open. No crash-recovery journal in v0.1.0 (auto-save bounds the loss to about a second).
 b) Add a crash-recovery journal in app data on every edit.
 Rec: a.

Q12 Save state values shown in the status bar (behaviour only; the final wording belongs to the v0.1.0 app window screen design).
 a) States: saved, edited (dirty, save pending), saving (shown only when a save takes longer than 300 ms, so it never flickers), failed, conflict (dialog open). Working labels: "Saved", "Edited", "Saving…", "Not saved", "Changed outside Lazuli".
 b) Only saved / not saved.
 Rec: a.

## Round 1 answers (grilling subagent)

All accepted with amendments: Q1 one EditorState per Document so undo survives switching. Q2 10 s cap fires even while 1 s debounce restarts; one save in flight. Q3 failed save doesn't move base. Q4 ignore .lazuli internals and temp files except binder.json; poll fallback; debounce joins atomic replace. Q5 defer reload/merge during IME composition or drag; frontmatter is one merge hunk; second outside change updates dialog; snapshot retention cap. Q6 missing-Document empty state offers Recreate file. Q7 shared fixtures plus parity test. Q8 lone CR and final newline rules. Q9 async commands, don't stall UI. Q10 single-instance forwards a different Project path; canonical paths resolve symlinks. Q11 FLAG: cancelling close on failed save can trap the writer; add Retry, Save a copy, Close anyway (snapshot, app data rescue fallback). Q12 idle clean always Saved; Not saved persists until success.

## Round 2 questions

Your round-1 amendments are all taken, with these readings:
- Q5: merge is line-based (diffy-style diff3) and the frontmatter block is one hunk; a silent reload or merge waits while an IME composition or a mouse drag is active; a second outside change during the dialog updates the dialog's disk side.
- Q6: the missing-Document empty state offers "Recreate file" (writes the last text back at the old path; reconcile step 3 returns the Item). New needed-screens row, wording left to the screen design.
- Q7: what counts is already fixed in docs/v010-scope.md (frontmatter and `%%` note text don't count, `^[…]` does). The parity test starts when the core counter exists.
- Q8: a lone CR counts as a line ending for the mixed rule; the core never adds or removes a final newline.
- Q9: see R2-Q1 for how long the lock is held.
- Q11: the Save failed dialog offers Retry and Save a copy…; on close or quit it also offers Close anyway, which writes the unsaved text as a snapshot (to app data `rescue/` when the Project folder can't be written).

R2-Q1 Rename or move with link rewrites across the Project.
 a) Order: flush-save the open Document; write `.lazuli/rename-journal.json` (old path, new path, list of Documents still to rewrite); rename on disk; write binder.json; rewrite each linking Document atomically, each with its own hash check, removing it from the journal as it goes; delete the journal. On open, a leftover journal is finished before reconcile. The Project lock is held for the whole operation (milliseconds to a few hundred ms); commands run on Tauri's async runtime so the UI thread never blocks, only other commands to that Project wait. The open Document, clean after the flush, gets its rewritten links as an ordinary outside-change reload (not in undo history, cursor mapped). Only one Document can be dirty per Project (one window, one pane), and it was flushed first.
 b) No journal: a crash leaves some links unrewritten, which show as missing links.
 c) Per-file locking so saves can interleave with the rewrite.
 Rec: a. Interleaving saves with a rewrite is the race the lock exists to prevent.

R2-Q2 IPC contract. Typed with pinned tauri-specta; one `CoreError` enum (serde-tagged `kind`: NotAProject, FormatTooNew, Damaged, NameBlocked, NameTaken, NotFound, Conflict, NotText, Io{message}) shared by the CLI's JSON output. Items are addressed by id, never by path. The UI keeps at most one save in flight per Document (a later save waits and replaces any queued one); the base hash makes a duplicate harmless, so no request ids.
 Commands (one window is bound to one Project; Project-scoped commands take no path):
  - app: `project_create(parent_dir, name)`, `project_open(path)` → ProjectView, `project_close()`, `recent_projects()`, `prefs_get()`, `prefs_set(theme?, zoom?)`, `restore_state_set(openItem?, cursor?, scroll?, expanded?, binderWidth?)` (UI debounces, ~2 s, and on close; window size is saved by the Rust side).
  - binder: `binder_get()`, `item_create(parent, index, kind, name)`, `item_rename(id, name)`, `item_move(id, parent, index)`, `item_trash(id)`, `trash_empty()`.
  - document: `document_open(id)` → {text, hash} | NotText; `document_save(id, base_hash, text)` → Saved{hash} | Unchanged | Merged{text, hash} | Conflict{disk_text, disk_hash} | Missing; `document_resolve(id, disk_hash, mine_text, choice: KeepMine|UseDisk)` → {text, hash}; `document_recreate(id)`; `attachment_add(bytes, ext)` → relative link path (pasted images, if the build map keeps image paste in v0.1.0); `save_copy(text, dest_path)`.
 Events (core → window): `binder_changed{tree}` (whole tree, after any reconcile or binder action), `document_changed{id, text, hash}` (outside change to the open Document), `document_missing{id}`, `prefs_changed{theme, zoom}` (to every window), `menu{action}` (menu items the UI handles: Undo, Redo, Find, Replace, Rename, Move to Trash, New Document, New Folder, Focus mode, Hide Binder, Save), `flush_request{token}` (before close or quit; the UI saves and answers with `flush_done(token, ok)`).
 Rust-only menu items: New Project, Open Project, Open Recent (native dialogs), Close Window, Quit, Theme, Zoom, Empty Trash (asks, then calls the core), About.
 Rec: accept this list, or name what's missing or wrong.

R2-Q3 Scale limits.
 a) No Document size limit up to 16 MB; a `.md` file over 16 MB opens in the "can't show" empty state. The core tracks only the one open Document's base per window. If the recursive watcher can't start (inotify watch limit, unsupported filesystem), the core falls back to `notify`'s PollWatcher at 2 s and logs it; the focus check and base-hash save check stay on in every case.
 b) Always poll on network or sync mounts (needs mount detection).
 Rec: a.

R2-Q4 Snapshot policy (automatic snapshots only in v0.1.0; the snapshots feature with its UI is later).
 a) File: `.lazuli/snapshots/<id>/<UTC time YYYY-MM-DDTHH-MM-SSZ>.md`, the exact bytes of that version. `.lazuli/snapshots/<id>/snapshots.json` lists {file, reason: outside-conflict | deleted | close-anyway, created}; the later feature adds titles there. Keep the 20 newest automatic snapshots per Item and delete older automatic ones; never delete any other file there. Not git-ignored (it is the writer's history, like notes). Empty Trash moves an Item's snapshot folder to the system trash with its notes. Rescue copies that can't go in the Project go to app data `rescue/<project folder name>/<id>-<time>.md`.
 b) No retention cap.
 Rec: a.

R2-Q5 Frontmatter ownership in v0.1.0.
 a) The frontmatter is part of the CodeMirror text, shown collapsed as the Properties pill; editing it is ordinary text editing, saved like any line. The core never writes frontmatter in v0.1.0: no command sets synopsis, label or status (the inspector is later), and ids never go in frontmatter (ADR 0003). The core's `frontmatter` module only splits the block from the body in v0.1.0; the line-edit writer (and its key-order proptest) lands with the inspector.
 b) The core parses frontmatter and the UI edits Properties through commands.
 Rec: a.

R2-Q6 Core modules and the CLI harness.
 Modules in `lazuli-core`: `project` (create, open, close, project.json, format check and upgrade), `binder` (tree, ids, create/rename/move/trash/empty, origins), `reconcile` (the nine steps), `index` (hash cache), `document` (read, save with base hash, encoding envelope, resolve, recreate), `merge` (three-way line merge), `links` (find and rewrite links for rename/move/trash clash), `names` (blocked names, clash suffixes), `atomic` (temp, fsync, persist, fsync dir, leftover temp cleanup), `watch` (debounced watcher, hash filter, poll fallback), `snapshots`, `frontmatter` (split only), `journal` (rename journal), `app_state` (state.json, prefs, recent), `events` (EventSink trait), `error` (CoreError).
 CLI (`lazuli`, every command has `--json`; Items addressed by Project-relative path or `id:<ULID>`): `new <dir> <name>`, `tree <project>`, `add <project> <parent> <name> [--folder] [--index N]`, `rename <project> <item> <name>`, `move <project> <item> <parent> [--index N]`, `trash <project> <item>`, `empty-trash <project>`, `cat <project> <item>`, `save <project> <item> [--base <hash>]` (text on stdin), `reconcile <project>` (prints what changed), `watch <project>` (prints events as JSON lines until killed), and hidden test commands `save-loop <project> <item>` (for the kill-mid-save test) and `merge <base> <mine> <theirs>`.
 Rec: accept, or name what's missing.

## Round 2 answers

All accepted with amendments: R2-Q1 idempotent journal, failed Document stays listed and the rest go on, auto-save paused, flush must succeed or rename refused. R2-Q2 Merged applied only if editor unchanged since send, else treat as outside change and save again; add document_close; add item_put_back. R2-Q3 only document_open reads the file. R2-Q4 same-second snapshot names get a suffix. R2-Q5 reconcile and watcher never scan .lazuli/ as Documents. R2-Q6 CLI exit codes per CoreError kind; CLI tests for CRLF/BOM.

## Round 3 (questions and answers)

- R3-Q1 watcher worker per Project takes the same lock, events queued and coalesced per path, never dropped: accepted.
- R3-Q2 one NFC plus case-fold name comparison on every OS; case-only rename via a temp name, journaled; unknown on-disk case clash counts: accepted.
- R3-Q3 format versions already settled in project-format.md; backup leaves out snapshots, failed upgrade rolls back: accepted.
