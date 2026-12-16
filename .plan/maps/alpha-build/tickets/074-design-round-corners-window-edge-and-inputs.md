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

- [x] `design-system/tokens.css`, `foundations/layout.md`, `components.md` and the Decisions table describe the new corner radii, the window edge and the input anatomy, with contrast checked in both themes.
- [x] A static preview page shows before and after for the About window, the New project dialog, a text input in every state, a select and a button row, with light on top and dark below. It lives in `design-system/preview/` and is served to the user with `html_preview` and `html_render`.
- [x] No file under `apps/` changes. The app change is a separate ticket that exists only after the user approves the preview.

## Answer

Proposal 074 is settled in the design system and waits for the user's approval. Every value is scoped under `[data-proposal="074"]` in `design-system/tokens.css`, so the app does not change yet.

- Corners: `--lz-radius-sm/md/lg` go to 6/8/12px, and the new `--lz-radius-window` is 12px.
- Window edge: the 1px `--lz-border-strong` frame goes away. In its place come 12px corners and `--lz-window-edge`, an inset hairline drawn above the page (light: 18% ink; dark: 60% black plus a 6% white inner line). Neither shows when the window is maximised or full screen.
- Inputs: one anatomy for every field and select. Border-box, 32px including the border, 10px side padding, 8px radius, a 1px `--lz-input-border`, the label 6px above, and 16px between fields. Focus is an accent border plus a 3px halo with no offset outline. Hover darkens the border, read-only gets a tinted fill, disabled is 45% opacity, and error gets a danger border, a danger halo and a message with an icon. Form buttons are 32px. The secondary button fill is `--lz-bg-hover` and its hover is `--lz-bg-active`.
- Why: the user's three notes. The 2px offset outline read as a thick blue frame, and `.inp { flex: 1 }` inside a column collapsed the fields to about 20px. All new pairs pass WCAG AA in both themes (non-text at least 3.04, text at least 5.21).
- Left out: no file under `apps/` changes. The app ticket moves the values into `:root`, deletes the scoped block and removes `.inp { flex: 1 }`. It starts only after the user approves `design-system/preview/index.html`. Bundling the Inter and Literata font files belongs to a later design ticket.

Report: [074 decision report](../assets/074-design-round-corners-window-edge-and-inputs-report.md). Council APPROVE in round 2 (claude 8, gemini 9, gpt skipped).

Timing: wall 9m, active 9m, user 0s, wait 0s, blocked 0s | implement 8m, handoff 44s | tools 41 (0 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 163k | cost $3.05 opus-5-5
