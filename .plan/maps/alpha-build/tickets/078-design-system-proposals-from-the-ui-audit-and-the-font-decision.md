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

- [ ] Every proposal group has a value or rule in `design-system/` (tokens or `components.md`), scoped so the app does not change yet, with a preview in both themes (light row on top, dark row below).
- [ ] The font decision is written down: bundle or replace, the fallback stack, and the file sizes.
- [ ] The user approves the preview.

## Handoff

Branch `t3/design-system-proposals-font-decision`, the `wip:` commit this section is in. Audit round 0: no council yet.

Done:
- `design-system/tokens.css`: scoped `[data-proposal="078"]` block (light, two dark blocks, reduced motion) for all 10 groups. Row height picked as 28px.
- `design-system/components.md`: "Proposal 078" section, one rule list per group.
- `design-system/foundations/typography.md`: "Bundled fonts": bundle Inter (wght, upright, 219 KB), Literata (opsz, upright + italic, 746 KB), JetBrains Mono (wght, upright, 86 KB). Total 1.05 MB, 199 KB of Latin at first paint. Uses `@fontsource-variable` packages, preloads the Latin uprights, and sets the fallback stacks.
- `.plan/maps/alpha-build/assets/078-preview-build.py` builds `078-preview.html` (light row on top, dark below, Latin fonts embedded). Rebuild: download the three `@fontsource-variable` tarballs (inter 5.3.2, literata 5.3.1, jetbrains-mono 5.3.1) into `<dir>/<name>/package/`, then run `python3 -I <script> <dir>`.
- Contrast pairs were checked with the WCAG formula and the numbers are in components.md.

Left, in order:
1. Render the preview with `html_preview`/`html_render` and fix anything visibly broken.
2. Deslop against `wayfinder/alpha-build-master`.
3. Run the council audit, up to 5 rounds, starting at round 1.
4. Write `## Answer` (the user has NOT approved the preview), the report `assets/078-design-system-proposals-from-the-ui-audit-and-the-font-decision-report.md`, run the Timing close, delete this section, commit, push, and open a PR against `wayfinder/alpha-build-master`.

Read first: this ticket, then the `git show --stat HEAD` files.
