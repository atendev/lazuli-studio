# Files and Obsidian (rows 22 to 28, ticket 012)

## Driving it with this harness
`rows_obsidian.py` opens a copy of a scratch Project in the installed Obsidian with a private profile (`obsidian.json` written into the private `XDG_CONFIG_HOME`, `--remote-debugging-port`), edits through Obsidian's own `vault.process` and `fileManager.processFrontMatter`, then drives Lazuli (rename, edit) and diffs the folders. `rows_dialect.py` answers the four forms of `012-vault/CHECKLIST.md` from Obsidian's API. `rows_dnd.py` drags a file out of a real Dolphin window onto each Lazuli window with a live-drag control.

## Gotchas
- Obsidian edits go through its API, not typing; the Properties panel is not clicked.
- Row 27 is Windows only; v0.1.0 ships Linux packages only.
