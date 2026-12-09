---
type: grilling
blocked_by: ["003"]
assets: []
claimed_by: wayfinder-master-1796824780
claimed_at: 2026-12-09T13:59:49Z
---

## Question

Which Markdown syntax does Lazuli read and write for each manuscript feature? Default: Obsidian's flavour where it has one, with small documented Lazuli extensions for the rest.

## Done when

- [ ] A table maps each feature (emphasis, headings, block quote, lists, footnotes, comments, inline annotations, highlights and their colours, named styles, images, links between documents, scene breaks) to its syntax.
- [ ] Each Lazuli extension renders as something readable in Obsidian.
- [ ] The table marks which features v0.1.0 supports.

## Answer

Decided with the user in a four-round grilling, 2026-12-09. Round four replaced the round-one colour answer after research found Obsidian's emoji highlight colours. The spec is [docs/markdown-dialect.md](../../../../docs/markdown-dialect.md), the reasons are [ADR 0002](../../../../docs/adr/0002-markdown-dialect.md), and [assets/005-dialect-sample.md](../assets/005-dialect-sample.md) holds every form. Obsidian rendering evidence: [assets/005-obsidian-rendering.md](../assets/005-obsidian-rendering.md).

- Every feature lives in the Markdown text, never as offsets in `.lazuli/`. Lazuli reads common variants, writes one form, and never normalises lines the writer did not touch.
- Writes: `*italic*`, `**bold**`, `~~strike~~`, `<u>underline</u>`, ATX headings, `-` and `1.` lists, `>` quotes, `* * *` scene breaks, `==highlight==`, `[[Name]]` links (shortest unique path when names clash), `![[image.png|400]]` embeds, `^[inline footnotes]`.
- Colours: Obsidian's six emoji highlight colours, `==🔵text==`; no emoji is the theme default.
- Extensions, both built only from Obsidian syntax: Comments `==anchor==%%note%%` (colour on the anchor) and Annotation colours `%%🔵 note%%`. Annotations are plain Obsidian `%%note%%`.
- Named styles: built-in Markdown styles only. Custom styles import as the nearest built-in style and are listed in the import report.
- v0.1.0 renders emphasis, underline, headings, block quote, lists, scene breaks, default highlights, Document links and images. Footnotes, Annotations, Comments, palette colours, callouts and task lists are kept byte for byte and shown as source.
- Rename in v0.1.0 updates `[[links]]` to the renamed Document inside the Project.
- Open checks in real Obsidian (emoji colour version, Comment rendering, partial-path links, Obsidian's rename update) go to the Dialect check in Obsidian ticket. Every form stays readable in the worst case.

Excluded: `<mark class>` palette highlights, `[blue]` note tags, HTML comment anchors, point-only comments, footnote-style comments, inline hex colours, Pandoc attribute syntax, custom named styles, reference footnotes as the written form, `---` and `#` scene breaks.

## Handoff

Branch `t3/markdown-dialect-design`, SHA in the `wip:` commit that adds this section. Context limit hit after council round 1.

Done: four grilling rounds with the user (all answers in `## Answer` above; round four switched colours to Obsidian's emoji highlights). Written: `docs/markdown-dialect.md`, `docs/adr/0002-markdown-dialect.md`, CONTEXT.md terms (Annotation, Comment, Palette, Scene break), four rows in `docs/needed-screens.md`, `assets/005-dialect-sample.md`, `assets/005-obsidian-rendering.md` (haiku research).

Council round 1 (last round used: 1, full mode, three seats):
- claude DISAPPROVE 6: (blocking) note ending in `%` wrote `%%50%%%` → fixed with padding rule; (minor) `* * *` lacked evidence → fixed, CommonMark cite plus open check; (minor) `^[…]` syntax unsourced → fixed, open check with `[^1]` fallback.
- gpt APPROVE 8: (minor) `%\%` encoding untested → fixed, clarified as Lazuli encoding plus open check.
- gemini: reply not yet read. Delegate taskId `node:delegated-task:command%3Amcp%3A0b9de816-5816-4c4a-be61-cf1b6d4fb4b8%3Adelegate-task%3Ae32f8e0b-bf45-4330-ab04-1b12a409510c`; read it with `task_status` and add its problems to the ledger.

Left, in order:
1. Read gemini's round 1 reply; fix its problems.
2. Council round 2 (dissenters: claude; plus gemini if it dissented; confirming round for gpt since its approval predates fixes). Rounds left: 4.
3. On APPROVE: decision report at `assets/005-markdown-dialect-report.md`, Timing close, resolution commit, delete this section.
4. Surfaced for the master: "Dialect check in Obsidian" (task, HITL, blocked by Obsidian behaviour check): open `assets/005-dialect-sample.md` in real Obsidian and settle the Open checks list in `docs/markdown-dialect.md`.

Read first: `docs/markdown-dialect.md`, then this ticket's `## Answer`.
