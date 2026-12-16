---
type: design
blocked_by: []
assets: ["user-note-about-window-border.png", "user-note-new-project-inputs.png"]
claimed_by: wfm-alpha-build-master-1797395493
claimed_at: 2026-12-16T05:44:09Z
---

## Question

How should Lazuli's corners, window edge and form inputs look? Settle it in the design system first, and serve it to the user for approval before any app code changes.

## What is known

- After the first v0.1.0 checklist run on 2026-12-16 the user said: "lets round the corners a bit", "there is this white-ish border when not full screen, and i dont like it", and "the spacing and highlighting for the inputs isn't good".
- Border: [assets/user-note-about-window-border.png](../assets/user-note-about-window-border.png) shows the About window with a light grey 1px frame and square corners against the dark page. Find where the frame comes from (the custom title bar window, `styles.css`, the Tauri window) and decide what the window edge should be in light and dark.
- Inputs: [assets/user-note-new-project-inputs.png](../assets/user-note-new-project-inputs.png) shows the New project dialog. The focused Name field has a thick blue ring and tight padding. The Location field, the Template select and the Name field each use a different border, height and padding. Decide one input anatomy: height, padding, border, focus ring, hover, disabled, error, and the select and the Choose… button that sit beside it.
- Radius tokens today: `--lz-radius-sm` 4px, `-md` 6px, `-lg` 10px (see `design-system/foundations/layout.md`). The About window and menus use other values in places (`styles.css` has an 8px).
- The design system rules: change `design-system/tokens.css` first, then the matching notes, check new pairs against WCAG AA in both themes. The canvas (https://claude.ai/artifact/TQrh4GsWV9cZPuPRjEG3Eu) is a picture of the system, and `tokens.css` wins when they disagree.
- UI skills are linked in `./.claude/skills`. Use `emil-design-eng` and `make-interfaces-feel-better`.
- The user wants light and dark boards, light row on top and dark row below.

## Done when

- [ ] `design-system/tokens.css`, `foundations/layout.md`, `components.md` and the Decisions table describe the new corner radii, the window edge and the input anatomy, with contrast checked in both themes.
- [ ] A static preview page shows before and after for the About window, the New project dialog, a text input in every state, a select and a button row, with light on top and dark below. It lives in `design-system/preview/` and is served to the user with `html_preview` and `html_render`.
- [ ] No file under `apps/` changes. The app change is a separate ticket that exists only after the user approves the preview.

## Handoff

Handoff 2. Branch `t3/design-round-corners-window-edge-1`, wip commit below (handoff 1's work cherry-picked on top of 762afac). Council round 1 dispatched; round 2 is next.

Done:
- Docs: `layout.md` radius table with a Proposed (074) column, form spacing tokens, new Window edge section; `components.md` 074 notes for Button, Text input anatomy table with contrast pairs, new Select section, Menu padding, Title bar edge; `color.md` two rows; README Decisions row. Contrast checked (script: same WCAG formula; all pairs >= 3.04 non-text, >= 5.21 text).
- Preview: font note (system-ui fallback, Noto Sans here per `fc-match system-ui`; JS swaps the note if Inter is installed), instant focus, `box-sizing: border-box` on After inputs (sonnet render check found a 22px overflow; fixed, not re-rendered). Render check: contentHeight 1942 per theme, no console errors, no other defects.
- Deslop: nothing to remove.

Council round 1 (auto, two-seat; gpt skipped: Copilot credits 18 <= 20):
- claude APPROVE 8. Minor: (1) duplicate dark override in tokens.css proposal: declined, mirrors the file's own dark-theme pattern; (2) Noto Sans claim unsupported: rebutted with `fc-match system-ui`; (3) "Template border all but vanishes" overstated: fixed, now names border-default at 1.36/1.35.
- gemini DISAPPROVE 7 (thread "074 council gemini round 1", gemini-4-neon). (1) blocking, input content-box 34px tall and overflowing: fixed (border-box in preview and components.md). (2) blocking, 074 secondary button rest = hover fill: fixed, hover is now `--lz-bg-active`. (3) minor, dark proposal selectors miss `data-proposal` on `<html>`: declined, the app ticket moves the values into `:root` and deletes the scoped block, so that selector never ships. (4) minor, danger message sits on raised not input fill: fixed, split into two contrast rows (6.57/6.35). Brief context in untracked `.council-074-brief.md`; diff in untracked `.council-074.diff` (regenerate; never commit either).

Left, in order:
1. Council round 2: send gemini its four rows (fixes above, rebuttal on 3) with the changed hunks; claude seat gets a confirming round on the same hunks.
2. Show the preview: inline copies via `compact.py`/`prune.py` (rebuild from index.html: drop comments, other theme, unused vars, small logo) then html_preview + html_render, Light then Dark, height 1942.
3. Report at `.plan/maps/alpha-build/assets/074-design-round-corners-window-edge-and-inputs-report.md` (include the font-file line for the next design ticket), commit, push, PR to `wayfinder/alpha-build-master`, Timing close, record Answer.

Read first: this ticket, `design-system/components.md` Text input, `design-system/preview/index.html` lines 256-360.
