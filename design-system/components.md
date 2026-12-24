# Components

The core set for the first version. Each entry lists anatomy, sizes and states. All values come from [tokens.css](tokens.css).

Every interactive component has these states unless noted: rest, hover, pressed, focus-visible, disabled. Focus-visible is always a 2px `--lz-focus-ring` outline with a 2px offset, except text inputs and selects (see Text input). Disabled uses 45% opacity and no pointer events.

## Button

| Variant | Background | Text | Border | Use |
|---|---|---|---|---|
| Primary | `--lz-accent` | `--lz-text-on-accent` | none | The one main action in a dialog or view |
| Secondary | `--lz-bg-hover` | `--lz-text-primary` | `--lz-border-default` | Other actions |
| Ghost | transparent | `--lz-text-secondary` | none | Toolbars, inline actions |
| Danger | `--lz-danger` | `--lz-text-on-danger` | none | Delete and empty trash, inside a confirmation only |

The dark-theme danger red is light (`#f28b82`), so its label is dark (`#16181c`, 7.44:1). White on it would be 2.39:1.

- Height `--lz-control-md` (28px), padding 0 12px, radius `--lz-radius-md`, text `--lz-text-md` at weight 500.
- A button in a dialog or a form row is `--lz-input-height` (32px) with 0 14px padding, so it lines up with the fields beside it. The secondary fill is `--lz-bg-hover`, so Cancel and Choose… read as buttons on a dark dialog (text 15.29:1 light, 10.53:1 dark). Its hover is `--lz-bg-active`, since its rest already uses `--lz-bg-hover`.
- Hover: primary goes to `--lz-accent-hover`, secondary to `--lz-bg-active`, the others to `--lz-bg-hover`.
- Icon buttons are square at `--lz-control-sm` (24px) in toolbars.
- Label is a verb in sentence case: "Compile", "Add scene", "Link vault".

## Text input

One anatomy for every text field and select:

| Part | Value |
|---|---|
| Box | `box-sizing: border-box`, `--lz-input-height` (32px) high including the border, full width of its column, padding 0 `--lz-input-pad-x` (10px), radius `--lz-radius-md` (8px), text `--lz-text-md` |
| Rest | 1px `--lz-input-border`, `--lz-input-bg` fill |
| Hover | border `--lz-input-border-hover`, easing over `--lz-duration-fast`. Only for a fine pointer (`@media (hover: hover)`) |
| Focus-visible | border `--lz-focus-ring` plus a `--lz-focus-halo-width` (3px) `--lz-focus-halo` ring outside it, no outline. It switches on at once, because focus mostly comes from the keyboard |
| Read-only | `--lz-input-bg-readonly` fill, same border, text stays `--lz-text-primary` and selectable |
| Disabled | 45% opacity, no pointer events |
| Error | border `--lz-danger`; with focus, the halo becomes `--lz-danger-halo`. Message below in 12px `--lz-danger` with a 14px alert icon |
| Label | above the field, `--lz-text-sm` weight 500 `--lz-text-secondary`, `--lz-field-label-gap` (6px) below it |
| Stack | `--lz-field-stack-gap` (16px) between one field and the next |
| Field with a button | the input fills the row, the button sits after it with an 8px gap and the same 32px height |

The halo replaces the 2px offset outline because an offset ring on a field draws a second box 2px away from the first, which read as a thick blue frame in the v0.1.0 New project dialog. The border carries the contrast and the halo carries the emphasis.

| Pair | Light | Dark |
|---|---|---|
| Input border on input fill | 3.34 | 3.36 |
| Input border on raised (dialog) | 3.34 | 3.04 |
| Input border on read-only fill | 3.14 | 3.57 |
| Hover border on input fill | 5.44 | 5.21 |
| Focus border on input fill | 5.42 | 7.05 |
| Danger border on input fill | 6.57 | 7.00 |
| Danger message text on raised (dialog) | 6.57 | 6.35 |
| Placeholder (tertiary) on input fill | 5.44 | 5.21 |

v0.1.0 had uneven fields because `.inp { flex: 1 }` inside a column `.fld` collapsed Name and Template to about 20px. Only a field in a `.row` flexes now, and every field has a fixed height.

## Select

A native `<select>` with `appearance: none` and the text input anatomy, padding-right 30px, and a 16px chevron (1.5px stroke, `--lz-text-secondary`) 9px from the right edge. The chevron ignores the pointer. Hover, focus, disabled and error match the text input.

## Binder tree

The left panel's main component.

- Row height `--lz-row-height` (28px). Indent 16px per level.
- Anatomy: disclosure chevron (12px), item icon (14px), title, optional word count on the right in `--lz-text-tertiary` with tabular figures.
- Hover: `--lz-bg-hover`. Selected: `--lz-bg-selected` with the title in `--lz-text-primary`. Selected while the tree has focus: add a 2px `--lz-accent` bar on the left edge.
- Multi-select with Shift and Cmd/Ctrl.
- Drag and drop: the dragged row lifts to elevation 1. A 2px `--lz-accent` line shows the drop position. Dropping onto a folder highlights the folder row with `--lz-accent-subtle`.
- Rename inline with F2 or a double click.
- Keyboard: arrows move, Left and Right collapse and expand, Enter opens, Delete moves to trash.

## Editor

- Background `--lz-bg-page`. Text column max width `--lz-ms-measure`, centred.
- Text uses the manuscript tokens in [foundations/typography.md](foundations/typography.md).
- Caret color `--lz-accent`. Selection `--lz-selection-text`. Search matches `--lz-highlight-search`.
- Spelling errors: a dotted 1px underline in `--lz-danger`. Grammar suggestions: a dotted underline in `--lz-warning`.
- Inline comments and annotations (after v0.1.0): a `--lz-warning-subtle` background on the anchored text, with the comment in the inspector.
- In a scrivenings view (several documents in one scroll), each document starts with a thin `--lz-border-subtle` divider and its title in `--lz-text-sm` sans, `--lz-text-tertiary`.

### Live preview, v0.1.0

What renders and what shows as source is in `docs/markdown-dialect.md` under "Live preview in v0.1.0". The approved mock, light and dark, is `.plan/maps/alpha-planning/assets/014-live-preview-mock.html`.

- **Source characters.** Characters v0.1.0 keeps but does not render, and the markers of a rendered form while the cursor touches it, share one style. Syntax characters (`%%`, `^[`, `[ ]`, `[!note]`, `**`, `#`) use `--lz-font-mono` at 0.84em in `--lz-text-tertiary`. The writer's own words inside a kept form (the note in `%%note%%`, the text of a footnote) stay in the manuscript font in `--lz-text-secondary`. Inside a highlight, source characters take `--lz-text-primary`, since tertiary on `--lz-highlight-mark` fails AA in dark.
- **Source blocks.** Tables, multi-line `%%` blocks and math blocks sit on a `--lz-bg-hover` fill with `--lz-radius-sm` and 8px by 12px padding. Tables and math use `--lz-font-mono` at 0.82em in `--lz-text-secondary`, so columns line up. Syntax characters in a source block use `--lz-text-secondary` (tertiary is 4.48:1 on the fill in dark).
- **Kept hint.** Hovering a kept span shows a tooltip, "Kept as written. Lazuli does not render this yet.", in 12px UI text on `--lz-bg-raised` with a 1px `--lz-border-default` border, `--lz-radius-md` and `--lz-shadow-md`. Not on frontmatter.
- **Highlight.** `==text==` uses `--lz-highlight-mark` with a 2px radius. A coloured highlight looks the same in v0.1.0, with its emoji visible.
- **Scene break.** Centred asterisks in `--lz-text-tertiary`, letter-spaced 0.9em, with a paragraph gap above and below. The file keeps `* * *` as written.
- **Links.** A Document link uses `--lz-text-link` with no underline. A link to a missing Document uses `--lz-text-tertiary` with a 1px dashed underline. An external link uses `--lz-text-link` with a 1px underline.
- **Lists.** A `•` bullet in `--lz-text-secondary`, with a 1.4em hanging indent per level. Numbers show as written.
- **Block quote.** A 3px `--lz-border-default` left rule, 14px inset, text in `--lz-text-secondary`. A callout looks the same, with its `[!type] title` line as source.
- **Image.** A block under its line, no wider than the text column, `--lz-radius-sm`. It keeps its place when the cursor shows the source line above it.
- **Frontmatter.** A "Properties" pill in 12px UI text, `--lz-text-secondary`, 1px `--lz-border-default` border, `--lz-radius-full`.
- **Headings.** Manuscript serif at weight 600, line height 1.25. H1 1.8em, H2 1.45em, H3 1.2em, H4 to H6 1.05em. Approved 2026-12-10.
- **Code.** Inline code is a chip: `--lz-font-mono` at 0.86em on `--lz-bg-hover` with a 3px radius and 1px 4px padding. A fenced block is a panel: `--lz-bg-hover` fill, `--lz-radius-sm`, 8px by 12px padding, mono at 0.84em in `--lz-text-primary`; the fence lines show as source while the cursor is inside.
- **Properties open.** With the pill open the YAML shows as a source panel under it: `--lz-bg-hover` fill, mono at 0.82em in `--lz-text-secondary`.

## Corkboard card

- Size 220 × 140px by default, resizable as a group.
- Background `--lz-bg-raised`, radius `--lz-radius-md`, elevation 1, 1px `--lz-border-subtle`.
- Title in `--lz-text-md` weight 600, synopsis in `--lz-text-sm` `--lz-text-secondary`, clamped to 5 lines.
- Label color shows as a 3px strip on the left edge. Status shows as a badge in the bottom right.
- Selected: 2px `--lz-accent` outline.

## Inspector

- Background `--lz-bg-sidebar`. Sections are collapsible with a 13px weight 600 header.
- Sections in order: synopsis, metadata (label, status, target), notes, linked vault notes, snapshots.
- Fields use the text input, select and tag components.

## Menu and context menu

- Background `--lz-bg-raised`, elevation 2, radius `--lz-radius-lg`, 6px inner padding (`--lz-menu-padding`, so the `sm` item corners sit concentric with the menu's).
- Item height 26px, padding 0 8px, radius `--lz-radius-sm`. Shortcut hint right-aligned in `--lz-text-xs` `--lz-text-tertiary`.
- Hover and keyboard highlight: `--lz-bg-hover`. No accent fill on menu items.
- Separators are 1px `--lz-border-subtle` with 4px margin above and below.
- A disabled item is at 45% opacity. A submenu opens to the right, level with its parent item, and the parent keeps the highlight.
- The app menu is these menus in the title bar on Linux and Windows. On macOS, use the native menu bar. Context menus are custom everywhere so they can match the theme.

## Title bar

Linux and Windows only. Behaviour is in `docs/v010-scope.md`, and the boards are in `.plan/maps/alpha-build/assets/060-screens-mock.html`.

- Height `--lz-titlebar-height` (38px), background `--lz-bg-canvas`, 1px `--lz-border-subtle` below. About and Keyboard Shortcuts use `--lz-bg-raised`.
- Three columns: menus, name, controls. The name is centred in the window, weight 500, `--lz-text-primary`. It shrinks first and ends in an ellipsis.
- Menu labels: 26px high, 9px side padding, radius `--lz-radius-sm`, `--lz-text-secondary`. Hover is `--lz-bg-hover`. The open menu is `--lz-bg-active` with `--lz-text-primary`.
- Controls: minimise, maximise, close, each 42px wide and the full height of the bar, with a 16px line icon. Hover is `--lz-bg-hover`. Close on hover is `--lz-danger` with `--lz-text-on-danger`. Each has an accessible name, and the maximise button becomes Restore when the window is maximised.
- An unfocused window dims the text and icons to `--lz-text-tertiary`.
- With a dialog open the menu labels are at 45% opacity and don't respond. The scrim starts below the bar, so the name and controls look as usual.
- The window has `--lz-radius-window` (12px) corners and the `--lz-window-edge` hairline, both removed when maximised or full screen. Without a compositor the corners are square. See [layout.md](foundations/layout.md) Window edge.

## Command palette

- Opens with Cmd/Ctrl+K. Centred, 560px wide, 20% from the top, elevation 3.
- Input at the top at 15px with no border. Results below at 26px rows, max 8 visible.
- Results group under small headers: documents, commands, vault notes.
- The highlighted row uses `--lz-bg-selected`.

## Dialog

- Width 440px (small) or 640px (large). Radius `--lz-radius-lg`, padding `--lz-space-6`, elevation 3, with the scrim.
- Title `--lz-text-lg` weight 600. Body `--lz-text-md`.
- Buttons bottom right. The primary button sits on the right on macOS and on the left of the pair on Windows and Linux, following each OS.
- Escape closes. Focus starts on the first input, or on the least destructive button.

## Tabs

- For switching editor views (text, corkboard, outline) and inspector sections.
- Height 28px. Text `--lz-text-md` in `--lz-text-secondary`. The active tab gets `--lz-text-primary` and a 2px `--lz-accent` underline.

## Status bar

- Height `--lz-statusbar-height` (24px), `--lz-bg-canvas`, top border `--lz-border-subtle`.
- Text `--lz-text-sm` in `--lz-text-tertiary`, tabular figures.
- Left: document words, session words. Right: target progress, save state, vault sync state.
- Save state shows "Saved" in text. It never animates or flashes.

## Toast

- Bottom right, 320px wide, elevation 2, radius `--lz-radius-md`.
- Icon, one line of text and an optional action button. Auto-dismiss after 5 seconds unless it has an action.
- Use toasts for background events (compile finished, vault re-indexed). Never use them for errors that need action. Those go in a dialog or inline.

## Badge

- Height 18px, padding 0 6px, radius `--lz-radius-sm`, `--lz-text-xs` weight 500.
- Neutral: `--lz-bg-active` with `--lz-text-secondary`. Status variants use the `-subtle` background with the full status color as text.
- Used for document status (draft, revised, final) and counts.

## Still to design

Checkbox and toggle, tag input, outline view table, snapshot comparison view, compile settings, start screen, vault linking flow.

## Proposal 078 (awaiting the user's approval)

The rules below come from the 075 UI audit (`.plan/maps/alpha-build/assets/075-ui-audit-findings.md`). Their values are in the scoped `[data-proposal="078"]` block of `tokens.css`, so the app does not change yet. Group 6 (focus mode) is already in `:root`. On approval, the app tickets move the values into `:root` and replace the older lines above that these rules contradict. The preview is `.plan/maps/alpha-build/assets/078-preview.html`.

1. **Fonts (F01).** Bundle Inter, Literata and JetBrains Mono. See [typography.md](foundations/typography.md) "Bundled fonts".
2. **Dialog frame (F04, F50, F51, F52, F74).**
   - Widths `--lz-dialog-width` 440px, `--lz-dialog-width-narrow` 360px, `--lz-dialog-width-large` 640px, each capped at `100vw - 2 × --lz-dialog-margin`.
   - The dialog is a three-row grid (title, body, buttons) with `max-height: calc(100vh - 2 × --lz-dialog-margin)`. Only the body scrolls (`min-height: 0; overflow: auto`). The title and the button row stay pinned.
   - Titles, body text, names, paths and error text take `overflow-wrap: anywhere`. A name never widens the dialog.
   - The button row wraps (`flex-wrap: wrap; justify-content: flex-end; gap: --lz-space-3`). When the dialog's content box is narrower than 240px (a container query on the dialog, reached only in a window under about 320px wide), buttons stack full width with the primary on top.
   - The scrim is `--lz-scrim`. Enter: the scrim fades in over `--lz-duration-fast`; the dialog goes from `opacity 0` and `scale(--lz-scale-enter)` to 1 over `--lz-duration-base` with `--lz-ease-out`, origin centre, via `@starting-style`. No exit motion: the dialog unmounts at once.
3. **Focus and state language (F07, F17, F26, F33, F42).**
   - The focus colour is always `--lz-focus-ring`, shown on `:focus-visible` only, in one of three forms by context. Bordered fields (inputs, the Find field, the rename field) use the 074 accent border plus `--lz-focus-halo`, and no outline. Free-standing controls (buttons, toggles, links) use a `--lz-focus-ring-width` outline at `--lz-focus-ring-offset`. Rows inside a scroller, a menu or a bar (Binder rows, recent projects, menu rows, menu bar labels) use the same width as an inset outline (`outline-offset: -2px`), so the scroller cannot clip it. One element never shows two of these.
   - Buttons press with `transform: scale(--lz-scale-press)` over `--lz-duration-fast`. The danger button hovers to `--lz-danger-hover` (8.66:1 light, 8.97:1 dark with its label; every pair is in `.plan/maps/alpha-build/assets/078-contrast.md`).
   - Disabled buttons drop opacity. They take `--lz-bg-disabled` with `--lz-text-disabled` (WCAG 1.4.3 exempts inactive controls; the lowest pairs are 4.07:1 light on an active fill over the sidebar and 4.41:1 dark on an active menu row, so the label stays readable), no hover, no press, `cursor: default`. A disabled primary loses its blue.
   - A toggle that is on (Find's Aa) shows `--lz-accent-subtle` with `--lz-accent-text`; its focus ring is the outline form, so on and focused stay distinct.
   - Binder: the selected row is `--lz-bg-selected` while the tree has focus and `--lz-bg-selected-inactive` when it does not. The row the keyboard is on gets the inset ring. The tree itself has no ring.
   - Menu bar: a label is armed (Alt or F10, or its menu open) with `--lz-bg-active` and `--lz-text-primary`; pointer hover stays `--lz-bg-hover`.
4. **Menus (F14, F31, F32, F36, F37, F38, F76).**
   - One highlight, painted from `data-active` that the menu's own state sets for pointer and keyboard alike. No bare `:hover` or `:focus` fill on items. The fill is `--lz-menu-item-active` (neutral; menus keep no accent fill).
   - Rows are `--lz-menu-row-height` (28px) in context menus and menu bar popups.
   - Disabled rows use `--lz-text-disabled`, `cursor: default`, and take no fill from the pointer. The keyboard can still land on them and they show the active fill, so the reader hears them.
   - The right column holds the `kbd` hint (`--lz-text-xs`, `--lz-text-tertiary`, `tabular-nums`) or a 12px SVG chevron in `--lz-text-tertiary`, on the same baseline.
   - A popup has `max-height: calc(100vh - top - --lz-space-3)` and scrolls. A submenu opens to the right and flips to the left when it would cross the window edge; it moves up to stay inside the bottom edge.
   - The menu bar dims to `--lz-opacity-dim` over `--lz-duration-fast` while a dialog is open. Menu bar popups open and close at once. Context menus fade in (opacity only) over `--lz-duration-fast`, no scale, no exit.
5. **Find card (F08, F39, F41, F42, F44).** Buttons and the field are `--lz-control-md`, padding `--lz-find-pad`, inset `--lz-find-offset` from the editor edges. The match count is `tabular-nums` and right-aligned in a reserved `--lz-find-count-width`, so the field never reflows as it changes. The replace row and its chevron snap, with no motion (Find is keyboard driven). The current match is `--lz-highlight-search-current`; other matches stay `--lz-highlight-search` (text on either is ≥ 5.22:1).
6. **Focus mode (F47, F49, F72).** The footer is `--lz-focus-footer-height`. The Esc hint fades over `--lz-duration-hint`, which reduced motion zeroes. Find lifts by `--lz-find-lift`, which the app sets at run time with `--lz-find-clearance` of space. When the pointer rests in the top `--lz-focus-reveal-zone` for `--lz-focus-reveal-delay`, the title bar fades in as an overlay (opacity over `--lz-duration-base`, no layout change) with a "Leave focus mode" button; it hides `--lz-focus-hide-delay` after the pointer leaves. Keys never reveal it.
7. **Drag indicator and empty states (F10, F21, F27, F66, F67).**
   - The drop line is `--lz-dropline-height` of `--lz-accent`, absolutely positioned on the edge of the row it lands beside (the bottom edge to land after it, the top edge to land before it) and indented to the target depth, `pointer-events: none`, never in the flow, no motion. A drop into a folder fills that row with `--lz-bg-selected`.
   - An empty section or an empty Trash shows one quiet row at child depth: `--lz-text-sm` in `--lz-text-tertiary`, not focusable or selectable ("Nothing here yet", "Trash is empty"). It is also a drop target.
   - No list row shows a fill unless it is hovered, selected or keyboard focused. The Start screen's first recent row loses its standing fill; Enter opens the focused row.
8. **Row and control sizes (F03, F08, F36, F64).** One row height, `--lz-row-height` 28px, for the Binder, menus, Recent projects and Keyboard Shortcuts. Find and toolbar controls are `--lz-control-md` (28px), menu bar labels `--lz-menubar-item-height` (28px), key caps `--lz-kbd-height` (20px). No pixel literals for these heights.
9. **Motion (F06, F70 to F74, F83, F84).** Durations only from `--lz-duration-*`, easing only `--lz-ease-out` or `--lz-ease-in-out`. Animate `opacity` and `transform` only: no `transition: all`, no width, height, top, left, margin or padding. No motion on hover, on drag indicators, or on things the keyboard opens (menus, Find, focus mode). The exceptions are the Binder chevron (`transform` over `--lz-duration-fast`, `--lz-ease-out`), the button press, the dialog and scrim enter, the context menu fade, the menu bar dim, the focus-mode title bar reveal and the focus hint. Reduced motion zeroes the durations and sets `--lz-scale-enter` and `--lz-scale-press` to 1.
10. **Scrollbars (F28, moved to `:root` by ticket 084).** Every scroller uses `scrollbar-width: thin` and `scrollbar-color: var(--lz-scrollbar-thumb) transparent`, plus the `::-webkit-scrollbar` fallback for WebKitGTK: `--lz-scrollbar-size` wide, transparent track, a full-radius thumb inset by `--lz-scrollbar-thumb-inset`, `--lz-scrollbar-thumb-hover` on hover. The thumb is at least 3.27:1 on every surface in light and 3.04:1 in dark (lowest on the raised surface).
