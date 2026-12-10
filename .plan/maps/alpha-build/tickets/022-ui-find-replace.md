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

## Answer

Find and replace is built as a floating card (design B) on `@codemirror/search`: Ctrl/Cmd+F finds with the selection as the query, Ctrl/Cmd+H opens the replace row, F3 and Ctrl/Cmd+G step, Escape closes and refocuses the editor, and Edit > Find and Replace open the same card. Matching is literal with a match case toggle, counts up to 1000, and shows "No matches" with a danger border. The card never covers the current match. Replace and replace all are single undo steps and mark the Document edited so auto-save follows. Search runs on the document text, so matches inside hidden markers are found; ticket 018 must keep that and reveal the source when the selection touches a match. Done test: Playwright `tests/e2e/find.spec.ts` passes. Full local CI passes (395 Rust, 107 Vitest, 17 Playwright). Audit: single-mode, round 2 APPROVE 8. Report: `../assets/022-ui-find-replace-report.md`.

Timing: wall 27m, active 16m, user 0s, wait 11m, blocked 0s | setup 19m, implement 30s, audit 6m (2 rounds) | tools 84 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 145k | cost $2.96 sonnet-5-5 + $0.01 haiku-5-5
