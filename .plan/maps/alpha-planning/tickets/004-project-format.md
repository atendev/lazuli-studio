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
