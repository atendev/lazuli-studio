# 005 core binder: decision report

Audit: council auto mode, round 1 Claude DISAPPROVE 7 (2 blocking, 1 minor), all fixed or answered; round 2 Claude APPROVE 8. The Gemini seat failed on its quota (resets in 65h) and the GPT seat had 18 credits left, so both counted as skipped; the audit ran as a single Claude seat with every problem fixed or rebutted. Declined: one minor (round 2) asking for test output; the output is in the final run (137 tests pass, fmt and clippy clean).

| Decision | Options | Choice | By |
|---|---|---|---|
| Document title vs file name | take file names / take titles | `item_create` and `item_rename` take the title; `.md` is added; other Items use the full name | implementer |
| Trash or move of an Item already in Trash, cycle moves, non-Folder destination | new error kinds / NotFound | refused with NotFound; no new `CoreError` kind | implementer |
| Put back with no origin | refuse / end of Manuscript | end of Manuscript | implementer |
| Put back index | end / old index | old index (`X 2.md` lands before the blocker) | implementer, test corrected |
| Unnamed Folder | `Untitled` / `Untitled Folder` | `Untitled Folder`, `Untitled Folder 2` | implementer |
| Empty Trash strays | ignore / move | non-dot strays in `Trash/` also go to the system trash | implementer |
| `trash_empty` signature | global trasher / injected | takes `&dyn Trasher`; CLI uses `SystemTrash` or hidden `--trash-dir` | implementer |
| index.json | write on open / memory only | rebuilt in memory on open, written on next change | implementer |
| `BinderChanged` emission | in core / command layer | left to ticket 012; the event now carries the typed `Binder` | implementer |
| proptest oracle | reconcile / direct | direct disk, tree and binder.json agreement (reconcile is ticket 006) | implementer |
| Empty Trash write failure (audit 1, blocking) | roll back / keep pruned tree | keep pruned tree: system-trash moves cannot be undone; error returned; next write drops them; documented and tested | council seat, fixed |
| Case-only rename evidence (audit 1, blocking) | trust final listing / inject rename | `rename_path_with` takes the rename call; unit tests check the temp-name sequence | council seat, fixed |
| ID reuse (audit 1, minor) | track removed ids / strengthen test | ULID collision is by construction; test now issues 30 more ids and checks all distinct | council seat, test strengthened |
| CLI `add` name | required / optional | optional (`Untitled`) | implementer |
| ulid 3.0 / sha2 0.11 | n/a | `Ulid::generate()`, manual hex of the digest | implementer |

Skipped gates: Jev audit (parent ran it), commit-gate question, CI steps 6 and 7 (child brief).
