---
type: grilling
blocked_by: ["002", "005"]
assets: []
claimed_by: wayfinder-master-1796859488
claimed_at: 2026-12-09T23:39:00Z
---

## Question

Which Markdown forms does the CodeMirror 6 live preview render in v0.1.0, and which show as source? Open: lists, tables, embeds, multi-line `%%` blocks, task lists, and how a kept form that the editor only half understands should look.

## Done when

- [ ] Each dialect feature is marked rendered, shown as source, or later, for v0.1.0.
- [ ] The rule for a form the editor only partly understands is written down.

## Handoff

Branch `t3/live-preview-scope-v010` (no git remote; commit only, master merges). Council audit not started: next round is 1.

Done:
- Auto-mode grilling, one round, sonnet subagent: all non-visual decisions in `assets/014-grilling-round1.md`.
- User picked the visual options, all as recommended: 1 kept source = D (syntax in small muted mono, the writer's words serif secondary); 2 source blocks = B (tinted panel, tables and math mono); 3 default highlight = B (new `--lz-highlight-mark` lemon token); 4 scene break = A (centred spaced asterisks). Mock: `assets/014-live-preview-mock.html`, https://claude.ai/artifact/9p94WhB157ZbNFu1qawrHU.
- Written: `docs/markdown-dialect.md` (Table row, Image and Annotation rows, new "Live preview in v0.1.0" section with the 8-rule partial rule), `design-system/tokens.css` (`--lz-highlight-mark` in 3 blocks), `foundations/color.md`, `components.md` (Live preview, v0.1.0 section), `open-questions.md` (removed engine and visibility items), `docs/needed-screens.md` row.
- Contrast found: tertiary on the source-block fill in dark is 4.48:1, and tertiary on the highlight in dark is 2.89:1. Rules added: source blocks use secondary, and source characters in a highlight use primary.

Left, in order:
1. Mock: add `.b-panel .blk.src .k{color:var(--lz-text-secondary)}` and `.hl .k{color:var(--lz-text-primary)}`, republish the same file path.
2. Optional: CONTEXT.md glossary term "Kept form"; design-system README decisions row "Markdown visibility".
3. Write `## Answer` in this ticket (decisions plus the Decisions line for the master).
4. `wft audit 1`, council-audit on the ticket, Done-when, map Notes/Decisions, and `git diff main...` (or `wayfinder/alpha-planning-master`).
5. Report `assets/014-live-preview-scope-v010-report.md`, timing close, commit, delete this section, DONE.

Read first: this ticket, `assets/014-grilling-round1.md`, `docs/markdown-dialect.md` lines 48-110, `design-system/components.md` Editor section.

Do not commit `.impeccable/config.json`.
