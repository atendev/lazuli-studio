# Project format: decision report

Ticket: Project format (`.plan/maps/alpha-planning/tickets/004-project-format.md`). Result: `docs/project-format.md` (format version 1), `docs/adr/0003-item-ids-in-lazuli-folder.md`, glossary terms in `CONTEXT.md`, rows in `docs/needed-screens.md`.

The grilling ran in an earlier thread: the user answered 19 questions and confirmed 14 details the main thread proposed. That thread's transcript holds the question-by-question wording; this report groups the decisions by topic, and the options in rows 1 to 19 are a summary of the alternatives, not the exact option lists the user saw. "User" below means a grilling answer or a confirmed detail. "Main thread" means a call made while building or fixing audit findings, not put to the user.

## Decisions

| # | Question | Options | Choice | Decided by |
|---|---|---|---|---|
| 1 | What marks a folder as a Project? | any folder; marker file | `.lazuli/project.json`; Open refuses other folders; no plain-folder conversion in v0.1.0 | User |
| 2 | Section folders | fixed English names; localized; configurable | `Manuscript/`, `Research/`, `Trash/`, fixed names, in that order; display names reserved for later in `project.json` `sections` | User |
| 3 | Where do pasted images go? | `Attachments/` at root; `Research/Attachments/`; next to the Document | `Research/Attachments/`, an ordinary Folder made on first paste, Obsidian-style `Pasted image YYYYMMDDHHMMSS` names (Q12, corrected after a mis-click) | User |
| 4 | Item identity | path; id in frontmatter; id in `.lazuli/` | ULID in `.lazuli/binder.json` only (ADR 0003) | User |
| 5 | Binder title | frontmatter `title`; file name | File name; rename renames the file and updates links; no number prefixes | User |
| 6 | Folder text and metadata | sidecar file; `index.md`; same-name file inside | `<Folder>/<Folder name>.md`, created on first text or key | User |
| 7 | Children of Documents | allow nested Documents on disk; Folders only | Only Folders have children; Scrivener subdocuments import as a Folder with text | User |
| 8 | Owned frontmatter keys | prefixed (`lazuli_*`); nested; flat plain names | Flat plain `synopsis`, `label`, `status`, `keywords`, `compile`, Obsidian types, only non-default values written | User |
| 9 | Keywords vs Obsidian tags | reuse `tags`; separate key | Separate `keywords`; `tags` kept as an unknown key | User |
| 10 | Label and status storage | by id; by name | By name; renaming in the list rewrites every Document | User |
| 11 | Document notes | frontmatter; sibling file; `.lazuli/notes/<id>.md` | `.lazuli/notes/<id>.md`, only when non-empty | User |
| 12 | Unknown keys and files | drop; keep | Kept verbatim, in frontmatter, JSON and `.lazuli/` | User |
| 13 | How Lazuli edits frontmatter | reserialize; line edits | Line edits only; reads Obsidian's normalized form too | User |
| 14 | Outside rename while closed | lose the Item; hash match; frontmatter id | Hash match against `index.json`, returning-path match, `missing` list; renamed and edited files come back as new Items | User |
| 15 | Outside delete | forget; keep as missing | `missing` list with id, path, parent, index; notes file kept; nothing auto-deleted in v0.1.0 | User |
| 16 | Trash | system trash at once; `Trash/` folder | `Trash/` section with origin for Put back; Empty Trash sends to the OS trash | User |
| 17 | Format versioning | semver; integer | Integer `format`, bumped only when an older app would misread; backup copy before upgrade; newer format refused | User |
| 18 | Room for later | per-feature files in `.lazuli/` and new keys | Table of later features and where each goes, no bump | User |
| 19 | `index.json` in git | commit; ignore | Ignored via `.lazuli/.gitignore`; it is a cache | User |
| 20 | Blocked names, new-Document names, line endings, dates | | Blocked character set, `Untitled N`, UTF-8 LF for new files, dates from the file system | User (confirmed details) |
| 21 | Where restore state and the open-Projects list live (asked by the v0.1.0 feature scope ticket) | in the Project; app data | App data `state.json`: `openProjects` paths plus per-Project state keyed by path, Items by id, cursor in UTF-16 units | Main thread, from the feature scope's need |
| 22 | Reconcile order and edge cases (round 1 fixes) | | Returning path before hash; empty files never hash-match; Folder renamed while closed (step 5); only empty, text-less vanished Folders are recreated; step 9 refreshes the hash | Main thread, from gemini round 1 |
| 23 | Trash origin needs the section | | `origin.section` added | Main thread, from gemini round 1 |
| 24 | Name clashes with Folder text | | Rename, New and Move refuse a Document named after its Folder and a Folder renamed to a child's name, case ignored, not inside section folders | Main thread, from claude round 1, gemini rounds 1 and 2, claude round 2 |
| 25 | Wrong-type value in an owned key | overwrite; show as found | Shown as found, replaced only when the writer edits the field | Main thread, from gemini round 1 |
| 26 | Non-Markdown Items' metadata | frontmatter impossible; sidecar | None in format 1; `.lazuli/meta/<id>.json` reserved | Main thread, from gemini round 1 |
| 27 | Atomic writes | | Every file Lazuli writes: temp file, fsync, rename, fsync folder | Main thread, from gemini rounds 1 and 2 |
| 28 | Links to trashed and emptied Items | | Trash keeps links resolving; emptied Items leave links as written, shown missing | Main thread, from claude round 1 |
| 29 | Folder text deleted outside | | Folder stays with id, place, children and notes; text and its keys are gone; nothing missing | Main thread, from claude round 2 |
| 30 | Windows device names | allow; block | Blocked, since Projects travel to Windows by git or sync | Main thread, from claude round 2 |
| 31 | Snapshots and notes under `.lazuli/` vs "no Documents under `.lazuli/`" | | Allowed: they are not Documents and are kept out of Obsidian on purpose | Main thread, from claude round 2 |
| 32 | What blocks opening | | Damaged `project.json`, missing or damaged `binder.json`; nothing else; unreadable notes shown as unreadable | Main thread, from claude round 2 |

## Audit

Council, full mode (all three seats had quota). Five-round cap.

| Round | claude | gemini | gpt |
|---|---|---|---|
| 1 | APPROVE 8, 4 minor | DISAPPROVE 7, 8 problems | APPROVE 9 |
| 2 | DISAPPROVE 7, 5 minor | APPROVE 8, 4 minor | APPROVE 9 |
| 3 | APPROVE 8, 2 minor | APPROVE 9 | APPROVE 10 |

Verdict: APPROVE at round 3. Every problem from rounds 1 and 2 was fixed except the one declined below.

## Declined minor problems

1. Round 1, claude: the work cited asset files outside the seat's read set. Declined: the files exist in the repo, and citing them is not a defect in the format.
2. Round 3, claude: the Windows device-name rule does not say it ignores case. Declined: the rule names Windows device names, and Windows matches those in any case, so the implementation follows that.
3. Round 3, claude: a missing `project.json` is not addressed in Versions. Declined: the Marker rule already covers it; a folder without `.lazuli/project.json` is not a Project and Open shows "not a Lazuli project".

## Left to other work

Named in the spec's "Left to other work": multi-window and multi-machine editing, locks and conflicted `binder.json` copies, and outside edits to an open Document (core architecture); starting label and status lists and which binder actions ship (v0.1.0 feature scope); blocked characters, multi-paragraph synopses, label colours and custom metadata in the Scrivener importer (v0.2.0). No new tickets.
