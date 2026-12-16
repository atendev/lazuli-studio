# Lazuli design system

Design notes for Lazuli, the manuscript writing app. See [../docs/naming.md](../docs/naming.md) for the product and name background.

Started 2026-12-09.

## Direction

Lazuli is a quiet modern tool. The interface uses neutral greys with a slight blue tint, and lazuli blue is the only brand color. The app makes no historical or illuminated-manuscript references in its visuals. The name carries that story, so the UI doesn't have to.

The manuscript is the point of the app. Everything else (the binder, the inspector, toolbars) sits around it at lower contrast and smaller sizes, and gets out of the way when the writer goes full screen.

## Decisions so far

| Topic | Decision |
|---|---|
| Platform | Tauri desktop app. The Rust backend serves a web frontend, so tokens live in CSS. |
| Aesthetic | Quiet modern tool. Neutral greys, one blue accent. |
| Themes | Light and dark designed together as equals. Neither is derived from the other. |
| Type | A book serif for manuscript text, a sans for app chrome, a mono for code and markup. |
| Markdown visibility | CodeMirror 6 live preview. Rendered forms hide their markers off the cursor. Kept forms show as source: syntax in small muted mono, block forms in a tinted panel. See [components.md](components.md) Editor. |
| Corners, window edge, inputs | Decided (074, approved): radius sm/md/lg 6/8/12px, 12px window corners with an inset hairline edge in place of the grey frame, and one 32px input anatomy with an accent border and 3px halo for focus. The values are in `:root` in [tokens.css](tokens.css); [preview/index.html](preview/index.html) is the frozen before/after comparison. |

## Principles

1. **The page comes first.** Manuscript text gets the highest contrast, the largest type and the most space on screen. App chrome uses secondary text colors and 12 to 13px type.
2. **Blue means action or selection.** Use lazuli blue for the primary button, the focus ring, the selected item, links and the text cursor. Don't use it for decoration, headings or icons at rest.
3. **One accent per view.** A screen has at most one filled blue button. Other actions use the secondary or ghost button.
4. **Keyboard first.** Every action has a command palette entry. Focus is always visible.
5. **Calm by default.** No animation over 240ms, no bouncing, nothing that moves while the writer types.
6. **Respect long sessions.** Writers spend hours in the app. Avoid pure black and pure white in dark mode, keep contrast at or above WCAG AA, and never flash.

## Files

| File | Contents |
|---|---|
| [tokens.css](tokens.css) | CSS custom properties. The source of truth for every value. |
| [foundations/color.md](foundations/color.md) | Palette, semantic color roles, contrast results. |
| [foundations/typography.md](foundations/typography.md) | Typefaces, UI type scale, manuscript settings. |
| [foundations/layout.md](foundations/layout.md) | Spacing, radius, sizes, the app window layout. |
| [foundations/elevation-motion.md](foundations/elevation-motion.md) | Shadows, layering and animation. |
| [foundations/iconography.md](foundations/iconography.md) | Icon set and usage. |
| [components.md](components.md) | Core components and their states. |
| [open-questions.md](open-questions.md) | Things still to decide. |
| [canvas/](canvas/project/canvas.json) | Source of the visual design canvas (artboards). |

## Visual canvas

The artboards live at https://claude.ai/artifact/TQrh4GsWV9cZPuPRjEG3Eu (private to the owner until shared). The Branding page has the overview, color, typography, spacing and elevation, and components in light and dark. The Screens page has the app window in light and dark and focus mode. New screens and examples get their own pages. The `canvas/` folder holds a copy of its source. The canvas is a picture of the system. When it and `tokens.css` disagree, `tokens.css` wins.

## Naming tokens

All tokens use the `--lz-` prefix. Components use the semantic tokens (`--lz-bg-page`, `--lz-text-secondary`), never the raw scales (`--lz-gray-300`). The raw scales exist so the semantic tokens have something to point at.

## Working rules

- Change a value in `tokens.css` first, then update the matching note.
- Check any new text and background pair against WCAG AA (4.5:1 for text, 3:1 for UI borders and icons) in both themes before adding it.
- Record a decision in the table above when it changes the direction.
