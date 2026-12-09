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

- [x] At least a CodeMirror 6 live-preview editor and a TipTap WYSIWYG editor (the two directions the research leaves open), both on the same sample chapter. Two or more throwaway editors run on the same sample chapter (typing, bold and italic, headings, a footnote, a comment, a wikilink, frontmatter hidden). Gaps stated in the Answer: the TipTap footnote definition label is missing and CodeMirror 6 does not render multi-line `%%` blocks, lists, tables or embeds.
- [ ] The editors run inside a Tauri window on Linux (WebKitGTK), and IME, spellcheck and scrolling on a 10k-word chapter are checked there. NOT MET: IME and spellcheck unverified (no input driver or dictionaries headless); load and scroll checked. Follow-up ticket surfaced.
- [x] The user has tried each and picked one.
- [ ] A save of an unedited and a lightly edited Obsidian file is diffed for each editor. PARTLY MET: synthetic Obsidian-style file; the real-file diff belongs to the Obsidian behaviour check ticket.
- [x] The decision records the engine, how much syntax shows and when, and what a save does to unchanged lines.

## Answer

Engine: **CodeMirror 6 live preview**, chosen by the user after trying CodeMirror 6 and a TipTap editor on the same sample chapter on a localhost page in their own browser. Load, scroll and typing were measured separately in a Tauri 2 window on Linux (WebKitGTK 2.54.2) running on a headless virtual compositor.

- **How much syntax shows, and when:** Markdown markers are hidden until the cursor touches the element. Inline marks (bold, italic, strike, code, highlight, comment, wikilink brackets, link URLs, footnote refs) reveal per element. Line-level marks (heading `#`, quote `>`, rule) reveal when the cursor is on that line. Frontmatter collapses to a "Properties" pill.
- **What a save does to unchanged lines:** nothing. The CodeMirror 6 document is the source text, so an unedited save is byte-identical and a light edit changes only the edited line. TipTap re-serialises: `__x__` to `**x**`, `*` bullets to `-`, 4-space nesting to 2, `1)` to `1.`, `[!note]` escaped, blank lines around `***` collapsed, tables re-padded, a trailing newline added. This was tested on a synthetic Obsidian-style file, not a real vault file.
- **Performance** (software-rendered virtual compositor, GPU untested): typing latency and scroll tie at the 60 Hz frame; CodeMirror 6 cold-mounts 10k words in 27-31 ms against 53-77 ms for TipTap (161-173 ms for its first mount in a session), with 40 DOM nodes against 352. Not a deciding factor.
- **Done-when status:** items 1, 3 and 5 are met. Item 4 is partly met (a synthetic file); the real-Obsidian-file diff belongs to the Obsidian behaviour check ticket. Item 2 is half met: load and scroll on a 10k-word chapter were checked in a Tauri window, but IME and spellcheck could not be verified (no input driver and no dictionaries on the headless machine). wry 0.58.2 still turns IME preedit off and WebKitGTK spellcheck is off by default; the prototype's runtime re-enables are untested. Follow-up ticket surfaced.
- **Prototype gaps, not decisions:** CodeMirror 6 does not render lists, tables, embeds or multi-line `%%` blocks; the TipTap footnote definition label is missing.

Full decision table, evidence and audit: [decision report](../assets/002-editor-feel-prototype-report.md). Prototype code: `assets/002-editor-prototype/`.

Timing: wall 27m, active 21m, user 3m, wait 1m, blocked 0s | grill 4m, implement 11m, audit 7m (3 rounds), fix 2m | tools 125 (12 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 154k | cost $4.28 sonnet-5-5 + $0.03 haiku-5-5
