---
type: grilling
blocked_by: ["003"]
assets:
  - 005-dialect-sample.md
  - 005-obsidian-rendering.md
  - 005-markdown-dialect-report.md
---

## Question

Which Markdown syntax does Lazuli read and write for each manuscript feature? Default: Obsidian's flavour where it has one, with small documented Lazuli extensions for the rest.

## Done when

- [x] A table maps each feature (emphasis, headings, block quote, lists, footnotes, comments, inline annotations, highlights and their colours, named styles, images, links between documents, scene breaks) to its syntax.
- [x] Each Lazuli extension renders as something readable in Obsidian.
- [x] The table marks which features v0.1.0 supports.

## Answer

Decided with the user in a four-round grilling, 2026-12-09. Round four replaced the round-one colour answer after research found Obsidian's emoji highlight colours. The spec is [docs/markdown-dialect.md](../../../../docs/markdown-dialect.md), the reasons are [ADR 0002](../../../../docs/adr/0002-markdown-dialect.md), and [assets/005-dialect-sample.md](../assets/005-dialect-sample.md) holds every form. Obsidian rendering evidence: [assets/005-obsidian-rendering.md](../assets/005-obsidian-rendering.md). Decision report and audit: [assets/005-markdown-dialect-report.md](../assets/005-markdown-dialect-report.md) (council APPROVE in round 4: claude 8, gemini 9, gpt 10).

- Every feature lives in the Markdown text, never as offsets in `.lazuli/`. Lazuli reads common variants, writes one form, and never normalises lines the writer did not touch.
- Writes: `*italic*`, `**bold**`, `~~strike~~`, `<u>underline</u>`, ATX headings, `-` and `1.` lists, `>` quotes, `* * *` scene breaks, `==highlight==`, `[[Name]]` links (shortest unique path ending when names clash, such as `[[Part 2/Chapter 1]]`), `![[image.png|400]]` embeds, `^[inline footnotes]`.
- Colours: Obsidian's six emoji highlight colours, `==🔵text==`; no emoji is the theme default.
- Extensions, both built only from Obsidian syntax: Comments `==anchor==%%note%%` (colour on the anchor) and Annotation colours `%%🔵 note%%`. Annotations are plain Obsidian `%%note%%`.
- Named styles: built-in Markdown styles only. Custom styles import as the nearest built-in style and are listed in the import report.
- v0.1.0 renders emphasis, underline, headings, block quote, lists, scene breaks, default highlights, Document links and images. Footnotes, Annotations, Comments, palette colours, callouts and task lists are kept byte for byte. Where a kept form is built on a rendered one, v0.1.0 renders that part and shows the rest as source: a coloured highlight renders as a default highlight with its emoji visible, a Comment's anchor renders as a highlight with its `%%note%%` as source, and a task renders as a list item with `[ ]` visible.
- Rename in v0.1.0 updates links to the renamed Document inside the Project: the target only, keeping `#heading` and `|display`; Markdown links get the new path.
- Open checks in real Obsidian (emoji colour version, Comment rendering, partial-path links, Obsidian's rename update) go to the Dialect check in Obsidian ticket. Every form stays readable in the worst case.

Excluded: `<mark class>` palette highlights, `[blue]` note tags, HTML comment anchors, point-only comments, footnote-style comments, inline hex colours, Pandoc attribute syntax, custom named styles, reference footnotes as the written form, `---` and `#` scene breaks.

Timing: wall 29m, active 17m, user 10m, wait 2m, blocked 0s | grill 7m, research 1m, audit 12m (2 rounds), fix 5m, handoff 1m | tools 156 (41 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 150k | cost $5.71 opus-5-5 + $0.07 haiku-5-5
