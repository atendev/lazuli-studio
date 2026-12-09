# Obsidian behaviour check

Obsidian 1.15.1 (Linux, installed at /usr/bin/obsidian). Hands-on test in a scratch vault outside the repo.

- Scratch vault: `/home/aten/Documents/lazuli-obsidian-scratch` (open it with "Open folder as vault"; do not touch the user's real vaults).
- Pristine copy: `/home/aten/Documents/lazuli-obsidian-scratch-baseline` (not a vault; the agent diffs against it).
- Helper: `/home/aten/Documents/lazuli-obsidian-scratch-baseline/ext.sh <atomic2|inplace2|fm3|rename1|diff>` simulates Lazuli writing a file, or shows what changed.

## Fixtures

| File | Purpose |
|---|---|
| `.lazuli/notes.md`, `.lazuli/nested/deep.md` | Markdown inside the hidden folder, marker `LAZULIDOTMDTOKEN` |
| `.lazuli/binder.json`, `.lazuli/data/sample.json` | JSON inside the hidden folder, marker `LAZULIDOTJSONTOKEN` |
| `lazuli-visible-control/control.md`, `control.json` | Control: same content in a normal folder, marker `LAZULIVISIBLETOKEN` |
| `Manuscript/Chapter 1.md` | Awkward frontmatter: comments, key order, odd quoting, flow and block lists, dates, bools, empty values, unknown nested key, block scalar |
| `Manuscript/Chapter 2.md` | External-edit target (atomic rename, then in-place) |
| `Manuscript/Chapter 3.md` | Lost-update target (external frontmatter change, then Obsidian edit) |

## Checklist

### Check 1: does Obsidian index or show `.lazuli/`?
1. Open the scratch vault. Turn Restricted mode off if asked. Leave Settings, Files and links on defaults.
2. File explorer: is `.lazuli` visible? Is `lazuli-visible-control` visible? Are `.json` files visible in the control folder?
3. Search (Ctrl+Shift+F): search `LAZULIDOTMDTOKEN`, `LAZULIDOTJSONTOKEN`, `LAZULIVISIBLETOKEN`. Which files match?
4. Quick switcher (Ctrl+O): type `deep`, `notes`, `control`. Which appear?
5. Link suggestion: in Chapter 1 type `[[deep` and `[[notes`. Do the `.lazuli` notes appear?
6. Graph view: do the `.lazuli` notes appear? (Chapter 1 does not link to them; `.lazuli/notes.md` links to `[[Chapter 1]]`, so look for an edge.) Check Chapter 1's Backlinks pane too.
7. Tags/Properties panes: do the `.lazuli` files contribute (`title` property)?

### Check 2: what does the Properties panel rewrite?
1. Open `Manuscript/Chapter 1.md`. Do not edit the body. Close the file.
2. Open it again. Properties view is on by default (Settings, Editor, Properties in document: Visible). In the Properties panel change only `status` from `Draft` to `Final`. Click out of the field. Wait 5 seconds.
3. Tell the agent. The agent runs `ext.sh diff`. Optionally repeat with: add a tag via the panel, add a new property `extra` = `1`, reorder two properties by drag, and change the `rating` type. Say which you did, in order, so the agent can diff after each one.

### Check 3: external change while the file is open
A. Open `Manuscript/Chapter 2.md`. Do not type. Tell the agent. The agent runs `ext.sh atomic2`. Watch the open editor for 10 seconds: does line two update live? Does a notice or dialog appear? Does the tab show anything?
B. Same open file. The agent runs `ext.sh inplace2`. Does line three update live?
C. Open `Manuscript/Chapter 3.md`. Do not type. The agent runs `ext.sh fm3` (changes `status` outside). Does the Properties panel show `EXTERNAL-Final`? Then click at the end of the body and type ` typed in obsidian`, wait 5 seconds. The agent diffs: did the frontmatter edit survive or did Obsidian write back its stale `Draft`?
D. Rename test: the agent runs `ext.sh rename1` (renames Chapter 2 outside). Does Chapter 1's `[[Chapter 2]]` link update or turn unresolved? Does the open tab follow, close or error?
E. If time allows: in Chapter 3, type without waiting and immediately tell the agent to run `fm3` again, to see the race.

## Results

Run on 2026-12-09, Obsidian 1.15.1, Linux, default settings, scratch vault only. The user ran the GUI steps and reported what they saw. The agent ran `ext.sh` and diffed the files on disk. Disk results are exact. UI results are the user's report.

### Check 1: `.lazuli/` is invisible to Obsidian

- File explorer: `.lazuli` is not shown. `lazuli-visible-control` is shown.
- Search: `LAZULIDOTMDTOKEN` and `LAZULIDOTJSONTOKEN` find nothing. `LAZULIVISIBLETOKEN` finds `control.md`.
- Quick switcher: `notes` and `deep` find nothing. `control` is found.
- Backlinks of Chapter 1 and graph view: no `.lazuli` file appears, though `.lazuli/notes.md` links to `[[Chapter 1]]`.
- On disk, nothing under `.lazuli/` changed during the whole session (the diff against the pristine copy lists no `.lazuli` entry).
- Not checked: tags and Properties panes (not reported), and the `.json` file in the control folder (not reported).
- Meaning: the user saw no `.lazuli` content in the explorer, search, switcher, backlinks or graph, and the disk diff shows Obsidian never rewrote the `.md` or `.json` files there. The `.json` visibility is inferred from the same folder, since the control `.json` was not reported.

### Check 2: Properties panel edit (status Draft to Final)

The body, line endings and the trailing-space line were byte-identical. Only the frontmatter was rewritten, wholesale, as normalized YAML.

| Before | After | Rule |
|---|---|---|
| `# top comment` line | removed | comments are dropped |
| `x-unknown-key: {nested: value, list: [1, 2]}  # trailing comment` | block mapping, comment dropped | unknown keys are kept, flow style becomes block, comments dropped |
| key order | unchanged | order is preserved |
| `title: "Chapter 1"` | `title: Chapter 1` | double quotes dropped when not needed |
| `synopsis: 'She said "hello" and left'` | `synopsis: She said "hello" and left` | single quotes dropped when not needed |
| `label: 'Plot: A'` | `label: "Plot: A"` | quotes kept when needed, normalized to double |
| `status:   Draft` | `status: Final` | spacing normalized |
| `words: 00123` | `words: 123` | numbers re-serialized |
| `rating: 4.50` | `rating: 4.5` | numbers re-serialized |
| `tags: [alpha, beta,gamma]` | block list | flow lists become block lists |
| `- Ada` (unindented) | `  - Ada` | list indent normalized to two spaces |
| `- "Ch. 1"` | `  - Ch. 1` | list item quotes dropped |
| `multi: \|` block scalar | kept | block scalars survive |
| `nothing:`, `empty_list: []`, `done: yes`, `flag: true`, dates | unchanged | kept as written |

Not run: the optional extra edits (add a tag, add a property, reorder, change a type). Treat the same normalization as likely, not as proven.

### Check 3: external change while the file is open

- A, atomic rename over an open, unedited file: the editor updated live, no prompt (user report). Disk confirms the write landed: Chapter 2 line two reads `EXTERNAL-ATOMIC edit of line two.`
- B, in-place overwrite of the same file: the editor updated live, no prompt (user report). Disk confirms line three reads `EXTERNAL-INPLACE edit of line three.`
- C, external frontmatter change, then typing in the body: the Properties panel updated live to the external value. After typing and waiting 5 seconds, the file on disk kept the external `status: EXTERNAL-Final` and gained the typed text on a new line, without the leading space the checklist asked for (no lost update). The panel showing the external value before typing suggests Obsidian had already reloaded the file; the reload itself was not observed.
- D, rename from outside: the open tab followed the rename. The `[[Chapter 2]]` link in Chapter 1 stayed as written on disk and showed as unresolved. Obsidian does not rewrite links for renames it did not make.
- Not run: E, the race where typing and an external write happen within a second or two. Obsidian's autosave on a dirty buffer is still untested.
