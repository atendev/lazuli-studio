# Color

Values live in [../tokens.css](../tokens.css).

## Palette

### Lazuli blue

The brand color. Lapis lazuli was ground into ultramarine, a deep, slightly violet blue. The 600 step is the main light-theme accent. The 500 step is the main dark-theme fill.

| Token | Hex | Use |
|---|---|---|
| `--lz-blue-50` | `#f2f5fd` | Reserved |
| `--lz-blue-100` | `#e8edfa` | Light selected row, subtle accent background |
| `--lz-blue-200` | `#c9d5f5` | Reserved |
| `--lz-blue-300` | `#afc2f8` | Dark accent text on selected background |
| `--lz-blue-400` | `#8aa6f5` | Dark links and focus ring |
| `--lz-blue-500` | `#3a62d4` | Dark accent fill, light focus ring |
| `--lz-blue-600` | `#2450b8` | Light accent fill and links |
| `--lz-blue-700` | `#1d43a0` | Light accent hover and accent text |
| `--lz-blue-800` | `#1e2a4a` | Dark selected row, subtle accent background |

### Neutrals

Greys carry a small amount of blue so they sit well next to the accent. The scale runs from `--lz-gray-0` (white) to `--lz-gray-950` (the darkest sidebar).

## Semantic roles

Components use these and nothing else.

| Role | Light | Dark | Use |
|---|---|---|---|
| `--lz-bg-canvas` | `#f7f8fa` | `#16181c` | Window background behind the page |
| `--lz-bg-sidebar` | `#f0f2f5` | `#121418` | Binder and inspector panels |
| `--lz-bg-page` | `#ffffff` | `#1b1e23` | The manuscript page and editor |
| `--lz-bg-raised` | `#ffffff` | `#23262c` | Menus, popovers, dialogs |
| `--lz-bg-hover` | 5% ink | 6% light | Row and button hover |
| `--lz-bg-active` | 9% ink | 10% light | Pressed state |
| `--lz-bg-selected` | `#e8edfa` | `#1e2a4a` | Selected row in a list or tree |
| `--lz-text-primary` | `#1b1d22` | `#e6e8ec` | Manuscript text, titles |
| `--lz-text-secondary` | `#585e69` | `#a3a9b4` | Labels, binder items, metadata |
| `--lz-text-tertiary` | `#646a75` | `#8a909b` | Placeholders, word counts, hints |
| `--lz-border-subtle` | `#e3e6eb` | `#24272d` | Panel dividers |
| `--lz-border-default` | `#cdd1d9` | `#2a2e35` | Cards, menus |
| `--lz-border-strong` | `#878d98` | `#6a707b` | Input borders, checkboxes |
| `--lz-accent` | `#2450b8` | `#3a62d4` | Primary button, selected indicator |
| `--lz-focus-ring` | `#3a62d4` | `#8aa6f5` | Keyboard focus outline |

Status colors (`--lz-danger`, `--lz-warning`, `--lz-success`) each have a `-subtle` background for banners and badges.

### Why dark mode has no pure black

The dark page is `#1b1e23` and dark text is `#e6e8ec`. Pure white on pure black causes halation for many readers during long sessions, and the slight blue tint keeps the dark theme consistent with the light one.

## Contrast

Checked 2026-12-09 with the WCAG 2.x relative luminance formula. AA needs 4.5:1 for body text and 3:1 for UI components.

| Pair | Light | Dark |
|---|---|---|
| Primary text on page | 16.86 | 13.62 |
| Primary text on canvas | 15.87 | 14.49 |
| Secondary text on sidebar | 5.82 | 7.81 |
| Tertiary text on sidebar | 4.85 | 5.74 |
| Tertiary text on raised | 4.91 | 4.72 |
| Primary text on selected row | 14.39 | 11.53 |
| Accent text on selected row | 7.59 | 8.01 |
| White on accent fill | 7.21 | 5.42 |
| White on accent hover | 8.89 | 6.35 |
| Link on page | 7.21 | 7.05 |
| Strong border on canvas | 3.14 | 3.70 (on sidebar) |
| Danger on its subtle background | 5.75 | 6.31 |
| Warning on its subtle background | 5.37 | 6.87 |
| Success on its subtle background | 5.23 | 6.96 |
| Input border on raised, proposal 074 | 3.34 | 3.04 |
| Focus border on input fill, proposal 074 | 5.42 | 7.05 |

Every pair passes AA. Tertiary text on the dark raised surface (4.72) has the least room, so don't darken it further.

## Text selection and search

- `--lz-selection-text` is a translucent blue so the selected text stays readable in both themes.
- `--lz-highlight-search` is a translucent amber. It must look different from selection, since a writer often has both on screen.
- `--lz-highlight-mark` is a translucent lemon for `==highlight==` in the manuscript. It is cooler and lighter than the search amber, so a highlight, a find match and a selection stay apart on one page. Primary text on it: 14.66:1 light, 7.55:1 dark. Tertiary text on it in dark is only 2.89:1, so source characters inside a highlight take `--lz-text-primary` (see the Editor component).

## Rules

- Blue marks action and selection only. Headings, icons at rest and decorative dividers stay neutral.
- Never put meaning in color alone. Pair status colors with an icon or a word.
- Label colors for manuscript documents (Scrivener-style labels) are still open. See [../open-questions.md](../open-questions.md).
