---
type: research
blocked_by: []
assets: []
---

## Question

Which editor engines can give seamless, WYSIWYG-feeling writing while storing documents as Obsidian-flavoured Markdown, and what does each cost? Candidates at least: TipTap/ProseMirror with a Markdown serializer, CodeMirror 6 with live-preview decorations (Obsidian's approach), Milkdown, and any source-preserving ProseMirror approach.

## Done when

- [ ] For each candidate: how faithfully it round-trips a hand-written Obsidian file (unchanged lines byte-identical or not), and which Obsidian syntax it loses (frontmatter, `%%comments%%`, callouts, wikilinks, `==highlight==`, footnotes).
- [ ] For each candidate: long-document performance (a 10k-word chapter), IME and spellcheck behaviour, and known problems in WebKitGTK (Tauri on Linux).
- [ ] For each candidate: how it could show several files as one continuous view (Scrivenings).
- [ ] Findings saved in `assets/001-editor-engines.md` with sources.
