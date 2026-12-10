# Ticket 013 decision report: native menu

Audit: single-mode (claude seat, haiku). Gemini skipped (weekly quota used up). GPT skipped (Copilot credits 18, under 20). Round 1 APPROVE 8, round 2 APPROVE 8, round 3 APPROVE 9. With one seat there was no cross-check; each problem was fixed, rebutted with evidence, or declined as clearly minor. Commit gate: auto mode, committed without a question to the user, never merged. Repo gates: `bun run ci` passes (331 tests; the WebKit smoke suite is skipped locally, it needs xvfb and tauri-driver). `cargo-nextest` was not installed in this worktree, so CI ran with the copy from a sibling worktree's `.tools/bin` on PATH; nothing was installed.

## Decisions

| # | Question | Options | Choice | Who |
|---|---|---|---|---|
| 1 | Where does the menu live? | build it inline in `lib.rs`; a table as data plus a builder | `menu.rs` holds the whole bar as a `const` table (items, ids, accelerators, handler, needs-Project) and `MenuState`. `native_menu.rs` builds the Tauri menu from it. The table test parses the scope doc and compares it with the table, so the doc and the app cannot drift | implementer |
| 2 | Accelerators | pick per item | As in the `docs/v010-scope.md` table: New Project Ctrl+Alt+N, Open Ctrl+O, New Document Ctrl+N, New Folder Ctrl+Shift+N, Save Ctrl+S, Close Ctrl+W, Quit Ctrl+Q, Undo/Redo Ctrl+Z / Ctrl+Shift+Z, Find Ctrl+F, Replace Ctrl+H, Rename F2, Focus mode F11, Hide Binder Ctrl+\, Zoom Ctrl+= / Ctrl+- / Ctrl+0 | implementer |
| 3 | Shortcut for Move to Trash | Delete; none | None. Delete and Backspace belong to the editor | implementer |
| 4 | Undo and Redo | native predefined items; `menu` events | `menu` events, so CodeMirror's own history handles them. Cut, Copy and Paste stay native predefined items | implementer |
| 5 | New Project flow | name dialog in Rust; picker then UI | Native folder picker, then a `new_project_requested` event to the UI. The name dialog is a UI screen in ticket 015 | implementer |
| 6 | A failed open from the menu | keep in the open list; drop it | Dropped from the open list, kept in recents, and `open_failed` is sent to the window once. Test checks `state.json` for both | implementer |
| 7 | Empty Trash wording | final text; placeholder | Placeholder string; ticket 016 replaces it. Confirm asks first, core runs only after Yes, Cancel changes nothing | implementer |
| 8 | About | build here; hook | `WindowHost::show_about`, a default no-op, until ticket 015 builds the window | implementer |
| 9 | A reused start window after menu Open | leave it empty; tell it | New `project_attached` event, so a start window that is reused loads its Project. This also fixes the second-launch path | implementer |
| 10 | Which window gets a menu action | the first; the focused one | The focused window. Before any focus event, the first label in a `BTreeMap`, so the choice is the smallest label, not arbitrary | implementer |
| 11 | Done test route | AT-SPI tree; dump the menu model | AT-SPI. After the app was run with `at-spi-bus-launcher --launch-immediately` and `at-spi2-registryd` started inside the private session, the registry activated. Read the real tree on a virtual KWin (own dbus session, own XDG dirs, socket `wl-agent`) and clicked Theme > Dark through the AT-SPI `click` action | implementer |
| 12 | Dependencies | none; add | `tauri-plugin-dialog` for the folder picker and the confirmation, `muda` (no default features) for the menu item types | implementer |

## Done test result

Tree order read through AT-SPI: File (New Project…, Open Project…, Open Recent > Book, New Document, New Folder, Save, Close Window, Quit), Edit (Undo, Redo, Cut, Copy, Paste, Find, Replace, Rename, Move to Trash, Empty Trash…), View (Focus mode, Hide Binder, Theme > System/Light/Dark, Zoom in, Zoom out, Actual size), Help (About Lazuli). Invoking Theme > Dark changed `state.json` `prefs.theme` from `"system"` to `"dark"`. `pgrep -a kwin` afterwards showed only the user's `wayland-1` compositor.

## Audit ledger

| Round | Seat | Verdict | Problems |
|---|---|---|---|
| 1 | claude | APPROVE 8 | 1 minor: the missing-recent test did not check the open list and recents. 2 minor: `focused_window` fallback picks an arbitrary window |
| 2 | claude | APPROVE 8 | 1 minor: the new check compared exact path strings, a risk on Windows |
| 3 | claude | APPROVE 9 | 1 minor: matching by folder name is weaker than an exact path |

- Round 1, problem 1 fixed: the test now reads `state.json` and checks the path is gone from `openProjects` and still in `recentProjects`.
- Round 1, problem 2 rebutted: `windows` is a `BTreeMap` (`shell.rs:86`), so `keys().next()` is the smallest label. The fallback applies only before the first focus event. The seat dropped it in round 2.
- Round 2, problem 1 fixed: the check uses `Path::ends_with("Alpha")`, which does not depend on separators.
- Round 3, problem 1 declined (one minor, one seat): the fixture has one Project named Alpha, so the result is the same as an exact comparison.

## For other tickets

Ticket 015 must listen for `menu`, `new_project_requested`, `open_failed`, `project_attached` and `action_failed`, and build About and the New Project name dialog. Ticket 016 replaces the Empty Trash wording.
