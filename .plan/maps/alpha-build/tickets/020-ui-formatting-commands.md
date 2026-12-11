---
type: task
blocked_by: ["018"]
assets: []
claimed_by: wfm-alpha-build-master-1796956780
claimed_at: 2026-12-11T02:40:22Z
---

## Question

Add the formatting commands and shortcuts for the forms v0.1.0 writes.

## Decisions used

- [Markdown dialect](../../alpha-planning/tickets/005-markdown-dialect.md): the Writes column. v0.1.0 has no toolbar and no Format menu, so these are keyboard shortcuts and CodeMirror commands (a build decision for this map; the shortcuts go in the app's help text and `docs/`).
- [Live preview scope](../../alpha-planning/tickets/014-live-preview-scope-v010.md): Forms in detail, lists (Enter continues, Tab and Shift-Tab follow the Document's existing indentation, numbers never renumbered).

## Tests

- Command tests on text and selection pairs: bold, italic, bold italic, strikethrough, underline `<u>`, inline code, highlight `==`, heading levels 1 to 6 and back to paragraph, block quote, bullet and numbered list toggles, scene break `* * *` with blank lines, link and Document link wrap.
- Toggling twice returns the original text; a command on an already-marked selection removes the mark; a command never changes lines outside the selection.
- Lists: Enter continues the marker and a second Enter on an empty item ends the list; Tab indents by the Document's existing indentation (2 spaces, 4 spaces or a tab); numbers are not renumbered.
- No shortcut collides with a menu accelerator (a test reads both tables).

## Done when

- [ ] The commands exist with documented shortcuts, all undoable as ordinary edits.
- [ ] **Done test:** the Playwright spec types a paragraph, applies bold, a heading and a list through shortcuts only, and the saved file matches the expected Markdown exactly.
