---
type: prototype
blocked_by: ["001"]
assets: []
claimed_by: wayfinder-master-1796824780
claimed_at: 2026-12-09T13:59:49Z
---

## Question

What should writing in Lazuli feel like, and which editor engine delivers it? The user wants writing "as seamless as possible", with backend cost no object. Build throwaway editors for the top candidates from the research on the same sample chapter, try them together, and pick.

## Done when

- [ ] At least a CodeMirror 6 live-preview editor and a TipTap WYSIWYG editor (the two directions the research leaves open), both on the same sample chapter. Two or more throwaway editors run on the same sample chapter (typing, bold and italic, headings, a footnote, a comment, a wikilink, frontmatter hidden).
- [ ] The editors run inside a Tauri window on Linux (WebKitGTK), and IME, spellcheck and scrolling on a 10k-word chapter are checked there.
- [ ] The user has tried each and picked one.
- [ ] A save of an unedited and a lightly edited Obsidian file is diffed for each editor.
- [ ] The decision records the engine, how much syntax shows and when, and what a save does to unchanged lines.
