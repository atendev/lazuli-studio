---
type: task
blocked_by: ["017"]
assets: []
claimed_by: wfm-alpha-build-master-1796905455
claimed_at: 2026-12-10 14:09 UTC
---

## Question

Build find and replace in the open Document.

## Decisions used

- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Find and replace (Ctrl+F finds, Ctrl+H replaces, themed CodeMirror search panel); Edit > Find and Replace menu events.
- Design: `design-system/components.md`.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- Find and replace bar

## Tests

- Vitest browser: Ctrl+F opens the panel with the selection as the query; next and previous wrap; match case toggles; replace and replace all are single undo steps; matches inside hidden markers are found and reveal the source; Escape closes and returns focus to the editor.
- The `menu { action: find | replace }` events open the same panel.
- A replace that changes the text marks the Document edited and auto-save follows.

## Done when

- [ ] The themed search panel exists in light and dark from the approved design.
- [ ] **Done test:** the Playwright spec finds a word, replaces all, the save sent holds the replaced text, and undo restores the original in one step.
