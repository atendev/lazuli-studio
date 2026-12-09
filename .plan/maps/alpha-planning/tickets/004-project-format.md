---
type: grilling
blocked_by: ["003"]
undermined_by: ["011"]
assets: []
claimed_by: wayfinder-master-1796824780
claimed_at: 2026-12-09T22:33:14Z
---

## Question

What exactly is on disk in a Lazuli project? The settled direction (see `docs/adr/0001-native-markdown-project-format.md`): one folder, Markdown documents with YAML frontmatter, folders mirroring the binder, and binder order plus Lazuli-only data in one hidden `.lazuli/` folder.

## Done when

- [ ] The folder layout is written down: manuscript, research, trash, attachments, `.lazuli/`.
- [ ] The `.lazuli/project.json` (or equivalent) schema: tree order, document identity (stable id or path), format version.
- [ ] The frontmatter keys Lazuli owns (title, synopsis, label, status, keywords, include-in-compile and so on), where notes for a document live, and the rule for unknown keys (kept verbatim).
- [ ] What happens when a file is added, renamed or deleted outside Lazuli.
- [ ] The format leaves room for later features (snapshots, targets, collections) without a breaking change.

## Handoff

Branch `t3/project-format-design`, see the latest `wip:` commit. Child of wayfinder-master; tag `wfm-alpha-planning-004-1796824780`.

**Done.** The grilling is finished: the user answered 19 questions and confirmed the 14 self-made details. Q12 Attachments is `Research/Attachments/` (corrected after a mis-click). Written: `docs/project-format.md` (the spec), `docs/adr/0003-item-ids-in-lazuli-folder.md`, glossary terms in `CONTEXT.md` (Missing Item, Synopsis, Label, Status, Keywords, Document notes, Trash origin), and rows in `docs/needed-screens.md`.

**Audit.** One round used, in full mode. gpt APPROVE 9. claude APPROVE 8 with 4 minor problems: 1 to 3 are fixed (child named after its Folder blocked, hash failure after a frontmatter rewrite stated, links to Trash and emptied Items stated), 4 is declined (it cited asset files outside its read set; not a defect). gemini DISAPPROVE 7, all 8 problems fixed: Trash origin now has `section`; the name rules cover Folder text clashes for Rename, New and Move; the reconcile steps are reordered (returning path before hash, empty files excluded, Folder-rename step 5, an empty Folder is recreated only when it has no text); step 9 updates `index.json`; the wrong-type key rule is clarified; the atomic write uses fsync; only Markdown carries frontmatter, with `.lazuli/meta/<id>.json` reserved for later.

**Left, in order.**
1. Round 2: send every seat the changed hunks (`git diff <first wip>~1 -- docs/project-format.md`); gemini first, plus the confirming round for claude and gpt. Rounds left: 4.
2. On APPROVE: write `assets/004-project-format-report.md` (every decision: question, options, choice, who decided, audit verdict, declined minors). Commit.
3. Step 8: Timing close, `## Answer` in this ticket, delete this Handoff section, commit, return DONE. Decisions line plus Surfaced: none (the handoffs go to Core architecture, v0.1.0 feature scope and the importer, all named in the spec's "Left to other work").

Read first: `docs/project-format.md`, then this ticket.
