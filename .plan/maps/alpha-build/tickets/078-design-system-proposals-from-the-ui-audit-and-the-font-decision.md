---
type: design
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797425913
claimed_at: 2026-12-16T13:03:00Z
---

## Question

Which design-system changes does the UI audit call for, and which faces does Lazuli ship (Inter and Literata, or a replacement)?

## What is known

- The 10 proposal groups are listed in [UI audit findings](../assets/075-ui-audit-findings.md) under "Design-system proposals": fonts, dialog frame, focus and state language, menus, Find card tokens, focus mode tokens, drag indicator and empty-state patterns, row and control sizes, motion tokens, scrollbars.
- F01: `design-system/tokens.css:38-39` names `Inter` and `Literata`, but no `@font-face` or font file ships and neither is installed, so every writer sees a system fallback. Decide: bundle woff2 files (subset), or replace the faces and change the stack.
- Duplicates to merge are in "Reconciled decisions" in the findings file (F06 = F29 chevron part = F70 = F71; F49b = F72). The row height pick (28px shipped, `--lz-row-height` says 26px) is made here (F03, F36).
- Corners, window edge and input anatomy belong to [074](./074-design-round-corners-window-edge-and-inputs.md) and are not repeated.
- Design system first. The user approves a preview (as for 074); no file under `apps/` changes. The app tickets marked as blocked by this one build to its result.

## Done when

- [x] Every proposal group has a value or rule in `design-system/` (tokens or `components.md`), scoped so the app does not change yet, with a preview in both themes (light row on top, dark row below).
- [x] The font decision is written down: bundle or replace, the fallback stack, and the file sizes.
- [x] The user approves the preview. (Approved 2026-12-16 at the batch 3 gate.)

## Answer

All 10 proposal groups have values in the scoped `[data-proposal="078"]` block of `design-system/tokens.css` and rules in `design-system/components.md` "Proposal 078"; the app does not change. Fonts: bundle Inter, Literata (opsz, with italics) and JetBrains Mono from `@fontsource-variable`, 1.05 MB total and 199 KB of Latin at first paint, with the fallback stacks in `design-system/foundations/typography.md` "Bundled fonts". Row height is 28px. Contrast checks are in `assets/078-contrast.md`. Preview: `assets/078-preview.html` (render `assets/078-preview.png`), light row on top, dark below. Council APPROVE in round 3 (claude 9, gemini 9, gpt skipped). **The user approved the preview on 2026-12-16**; the app tickets move the values into `:root`. Report: `assets/078-design-system-proposals-from-the-ui-audit-and-the-font-decision-report.md`.

Timing: wall 16m, active 14m, user 0s, wait 1m, blocked 0s | implement 9m, audit 6m (3 rounds) | tools 101 (14 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 146k | cost $5.30 opus-5-5 + $0.03 haiku-5-5
