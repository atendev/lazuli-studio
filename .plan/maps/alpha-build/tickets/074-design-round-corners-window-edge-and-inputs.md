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

Branch `t3/design-round-corners-window-edge`, wip commit below. No council round run yet (next is round 1).

Done:
- Border source found: `apps/desktop/src/styles.css:685` `.frame[data-edge="line"] { border: 1px solid var(--lz-border-strong) }`, set by `TitleBar.tsx:81` when not maximised or full screen. Windows are undecorated, not transparent (`src-tauri/src/host.rs:186,290,312`), so corners are square. GTK theme is not the source.
- Input bug: `.inp { flex: 1 }` (styles.css ~545) collapses Name and Template to ~20px inside the column `.fld`; Location keeps 28px. Global `:focus-visible` 2px outline + 2px offset is the thick ring.
- `design-system/tokens.css`: proposal block scoped to `[data-proposal="074"]` (app never sets it, so app unchanged). Radius sm 6, md 8, lg 12, window 12, menu padding 6; input 32px, pad 10, label gap 6, stack 16; focus = accent border + 3px halo; window edge hairline overlay. Contrast checked (input border L 3.34, D 3.04 raised / 3.36 fill; focus L 5.42, D 6.39).
- `design-system/preview/index.html` + `build.py` (inlines tokens with themes scoped to `.lz-light`/`.lz-dark`, plus logo). Run `python3 -I design-system/preview/build.py` after token edits.

Left, in order:
1. html_preview needs inline `html` (path refused). Make a compact copy (strip comments, small logo) and preview light and dark separately; page is >2000px so render two frames, Light then Dark.
2. Update `foundations/layout.md` (radius table, proposed column), `components.md` (Text input anatomy, Select, Button secondary fill, Menu padding, Title bar window edge, focus rule), README Decisions row, `foundations/color.md` contrast rows.
3. Deslop, council rounds, report at `.plan/maps/alpha-build/assets/074-design-round-corners-window-edge-and-inputs-report.md`, push, PR to `wayfinder/alpha-build-master`.

Read first: this ticket, `design-system/tokens.css` tail, `design-system/preview/index.html`.
