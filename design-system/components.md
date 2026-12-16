# Components

The core set for the first version. Each entry lists anatomy, sizes and states. All values come from [tokens.css](tokens.css).

Every interactive component has these states unless noted: rest, hover, pressed, focus-visible, disabled. Focus-visible is always a 2px `--lz-focus-ring` outline with a 2px offset, except text inputs and selects (see Text input). Disabled uses 45% opacity and no pointer events.

**Proposal 074** is marked below. Its values live under `[data-proposal="074"]` in [tokens.css](tokens.css), and [preview/index.html](preview/index.html) shows them beside v0.1.0. Until the user approves it, the current values stand.

## Button

| Variant | Background | Text | Border | Use |
|---|---|---|---|---|
| Primary | `--lz-accent` | `--lz-text-on-accent` | none | The one main action in a dialog or view |
| Secondary | `--lz-bg-raised` (074: `--lz-bg-hover`) | `--lz-text-primary` | `--lz-border-default` | Other actions |
| Ghost | transparent | `--lz-text-secondary` | none | Toolbars, inline actions |
| Danger | `--lz-danger` | `--lz-text-on-danger` | none | Delete and empty trash, inside a confirmation only |

The dark-theme danger red is light (`#f28b82`), so its label is dark (`#16181c`, 7.44:1). White on it would be 2.39:1.

- Height `--lz-control-md` (28px), padding 0 12px, radius `--lz-radius-md`, text `--lz-text-md` at weight 500.
- 074: a button in a dialog or a form row is `--lz-input-height` (32px) with 0 14px padding, so it lines up with the fields beside it. The secondary fill is `--lz-bg-hover`, so Cancel and Choose… read as buttons on a dark dialog (text 15.29:1 light, 10.53:1 dark). Its hover is `--lz-bg-active`, since its rest already uses `--lz-bg-hover`.
- Hover: primary goes to `--lz-accent-hover`, the others get `--lz-bg-hover`.
- Icon buttons are square at `--lz-control-sm` (24px) in toolbars.
- Label is a verb in sentence case: "Compile", "Add scene", "Link vault".

## Text input

v0.1.0:

- Height 28px, padding 0 8px, radius `--lz-radius-md`, 1px `--lz-border-strong` border, `--lz-bg-page` background.
- Focus: border becomes `--lz-accent` and the focus ring shows.
- Error: border becomes `--lz-danger`, with a 12px message below in `--lz-danger` and an alert icon.
- Labels sit above the input in `--lz-text-sm`, `--lz-text-secondary`.

Proposal 074, one anatomy for every text field and select:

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

The app bug behind the uneven fields in v0.1.0 is `.inp { flex: 1 }` inside a column `.fld`, which collapses Name and Template to about 20px. The app ticket removes it; the anatomy above gives every field a fixed height.

## Select

Proposal 074. A native `<select>` with `appearance: none` and the text input anatomy, padding-right 30px, and a 16px chevron (1.5px stroke, `--lz-text-secondary`) 9px from the right edge. The chevron ignores the pointer. Hover, focus, disabled and error match the text input.

## Binder tree

The left panel's main component.

- Row height `--lz-row-height` (26px). Indent 16px per level.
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

- Background `--lz-bg-raised`, elevation 2, radius `--lz-radius-lg`, 4px inner padding (074: `--lz-menu-padding`, 6px, so the `sm` item corners sit concentric with the menu's).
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
- The window has square corners and a 1px `--lz-border-strong` border, removed when maximised or full screen.
- 074: `--lz-radius-window` (12px) corners and the `--lz-window-edge` hairline instead of the border, also removed when maximised or full screen. See [layout.md](foundations/layout.md) Window edge.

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
