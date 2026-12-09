---
type: task
blocked_by: []
assets: []
claimed_by: wayfinder-master-1796824780
claimed_at: 2026-12-09T13:59:49Z
---

## Question

The Obsidian research left two facts that only a hands-on test can settle. The project format depends on them. In a scratch vault with real Obsidian:

1. Does Obsidian index or show a `.lazuli/` folder that holds `.md` and `.json` files?
2. When a user edits one property in the Properties panel, what does Obsidian rewrite in the rest of the frontmatter (key order, quoting, list style, comments, unknown keys)?
3. When a file Lazuli would write is changed outside Obsidian while open there, what does Obsidian do?

This is HITL unless an agent can drive Obsidian. The agent prepares the scratch vault and the sample files, and the user runs the checks and reports.

## Done when

- [x] A scratch vault with sample files exists outside the repo, with a checklist of steps.
- [x] The three results are recorded in `assets/011-obsidian-behaviour.md`.

## Answer

Tested in real Obsidian 1.15.1 on Linux, scratch vault only. Full results: `assets/011-obsidian-behaviour.md`. Decision report: `assets/011-obsidian-behaviour-check-report.md`.

1. `.lazuli/` is invisible. The user saw no `.lazuli` content in the explorer, search, switcher, backlinks or graph, while an identical control folder indexed normally. Obsidian never wrote to any file in `.lazuli/`. Hidden `.md` and `.json` under `.lazuli/` are safe.
2. A Properties panel edit rewrites the whole frontmatter block as normalized YAML and leaves the body byte-identical. Key order and unknown keys survive. Comments (full-line and trailing) are dropped. Flow lists and maps become block style, list items are indented two spaces, needless quotes are dropped, `Plot: A` gets double quotes, `00123` becomes `123` and `4.50` becomes `4.5`. Block scalars, empty values, `yes`, `true` and dates stay as written. Lazuli must not keep data in comments or depend on byte-exact YAML.
3. External writes, atomic rename or in place, show in the open editor live with no prompt. An external frontmatter change survived a later body edit in Obsidian (no lost update seen). An external rename is followed by the open tab, but links to the old name are not updated and show as unresolved.

Not run: the optional extra Properties edits, the typing-versus-external-write race, tags and Properties panes for `.lazuli`, and the control `.json` file.

