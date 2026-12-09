---
type: research
blocked_by: []
assets: [001-editor-engines.md]
---

## Question

Which editor engines can give seamless, WYSIWYG-feeling writing while storing documents as Obsidian-flavoured Markdown, and what does each cost? Candidates at least: TipTap/ProseMirror with a Markdown serializer, CodeMirror 6 with live-preview decorations (Obsidian's approach), Milkdown, and any source-preserving ProseMirror approach.

## Done when

- [ ] For each candidate: how faithfully it round-trips a hand-written Obsidian file (unchanged lines byte-identical or not), and which Obsidian syntax it loses (frontmatter, `%%comments%%`, callouts, wikilinks, `==highlight==`, footnotes).
- [ ] For each candidate: long-document performance (a 10k-word chapter), IME and spellcheck behaviour, and known problems in WebKitGTK (Tauri on Linux).
- [ ] For each candidate: how it could show several files as one continuous view (Scrivenings).
- [ ] Findings saved in `assets/001-editor-engines.md` with sources.

## Answer

Findings: [assets/001-editor-engines.md](../assets/001-editor-engines.md). Facts the editor feel prototype relies on:

- Fidelity: only CodeMirror 6 with live-preview decorations keeps unchanged lines byte-identical. The Markdown text is the document, as in Obsidian's Live Preview. TipTap, prosemirror-markdown and Milkdown parse the file and write it back out, so they reformat it, and their trackers show round-trip bugs.
- Obsidian syntax: no engine supports frontmatter, wikilinks, callouts, `%%comments%%` or `==highlight==` out of the box. Lazuli writes these extensions for whichever engine wins.
- Source-preserving ProseMirror exists only as GitLab's feature-flagged source-map work. No library ships it.
- CM6 libraries are thin: `codemirror-live-markdown` is archived and `codemirror-rich-markdoc` has known bugs. Plan to build the live-preview layer ourselves on `@codemirror/lang-markdown`.
- Linux webview: wry turns off IME preedit (inline composition for CJK input) on every Linux webview. PR #1724 adds an opt-in and is still open. This affects every engine. CM6's recent IME bugs centre on decorations.
- Not measured: typing speed on a 10k-word chapter, and a round trip of a real Obsidian file. The prototype measures both.
- Scrivenings (several Documents in one view): no existing example in either engine. Designs in the findings are inference.
