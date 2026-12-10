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

## Handoff

Branch `t3/ui-find-replace`. User chose design B (floating card, replace row under a chevron) and "No matches" with danger border. Mock is `assets/022-screens-mock.html` (artifact LkeSaP476hurhSsqxev5BP). Audit rounds used: 0.

Done: `src/findPanel.ts` (CodeMirror search engine plus custom floating panel, Mod-f, Mod-h, F3, Mod-g, Escape, count label, `clearOfCard` lifts text so the card never covers the match), `src/findTheme.ts`, `src/findPanel.test.tsx` (11 Vitest tests), `tests/e2e/find.spec.ts` (Done test), small edits in `editorController.ts` (`findExtensions`, `openFind`) and `ProjectWindow.tsx` (menu find/replace), `@codemirror/search@6.5.11` added, `docs/needed-screens.md` row set to done. Biome, tsc, Vitest (105 pass on chromium) and Playwright (17 pass) are green locally. The first Vitest run showed one cold-start failure per file; the rerun was clean.

Left, in order:
1. Council audit, `single-mode` (Claude seat only), round 1 against the ticket's Done checklist. Fix until APPROVE (max 5).
2. Decision report to `.plan/maps/alpha-build/assets/022-ui-find-replace-report.md` (no unslop). Must note: 018 must keep matches inside hidden markers found by search (search runs on doc text) and reveal source when selection touches them; replace state and query live per EditorState; Escape in focus mode (025) may clash.
3. Commit, push, open PR against `wayfinder/alpha-build-master`, `link_pull_requests`. Skip CI.
4. Write `## Answer`, delete this Handoff section, run the Timing close, commit, push, return DONE with Decision line. Master edits map.md.

Read first: `findPanel.ts`, `findPanel.test.tsx`, `findTheme.ts`.
