---
type: prototype
blocked_by: ["001"]
assets: []
---

## Question

What should writing in Lazuli feel like, and which editor engine delivers it? The user wants writing "as seamless as possible", with backend cost no object. Build throwaway editors for the top candidates from the research on the same sample chapter, try them together, and pick.

## Done when

- [ ] Two or more throwaway editors run on the same sample chapter (typing, bold and italic, headings, a footnote, a comment, a wikilink, frontmatter hidden).
- [ ] The editors run inside a Tauri window on Linux (WebKitGTK), and IME, spellcheck and scrolling on a 10k-word chapter are checked there.
- [ ] The user has tried each and picked one.
- [ ] The decision records the engine, how much syntax shows and when, and what a save does to unchanged lines.
