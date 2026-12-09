# Typography

Lazuli uses three families with separate jobs.

| Role | Family | Fallbacks | License |
|---|---|---|---|
| Manuscript | Literata | Source Serif 4, Georgia, serif | SIL OFL |
| UI | Inter | system-ui, Segoe UI, sans-serif | SIL OFL |
| Code and markup | JetBrains Mono | ui-monospace, SF Mono, Menlo | SIL OFL |

Ship all three inside the Tauri bundle. The app works offline, so it can't load fonts from a CDN. Use the variable font files to keep the bundle small.

## Why these

- **Literata** was designed for long-form reading on screens (it was the default face in Google Play Books). It has optical sizes, real italics and small caps, which fiction and nonfiction both need.
- **Inter** has tabular figures for word counts and targets, and stays legible at 11 to 13px.
- **JetBrains Mono** is for Markdown source view, front matter and any Obsidian syntax shown raw.

## UI type scale

Desktop apps use smaller type than websites. The base UI size is 13px.

| Token | Size | Weight | Use |
|---|---|---|---|
| `--lz-text-xs` | 11px | 500 | Badges, keyboard shortcut hints |
| `--lz-text-sm` | 12px | 400 | Status bar, inspector metadata, captions |
| `--lz-text-md` | 13px | 400 | Default UI text, binder items, menus, buttons |
| `--lz-text-lg` | 15px | 600 | Panel titles, dialog titles |
| `--lz-text-xl` | 18px | 600 | Empty state headings, onboarding |
| `--lz-text-2xl` | 22px | 600 | Project title on the start screen |

UI line height is 1.4. Turn on `font-feature-settings: "tnum"` wherever numbers update live, such as word counts and session targets, so they don't shift sideways while the writer types.

## Manuscript settings

These are the defaults. Writers can change all of them per project, and the editor should let them pick any installed font.

| Token | Default | Notes |
|---|---|---|
| `--lz-ms-size` | 18px | Range offered in settings: 14 to 28px |
| `--lz-ms-leading` | 1.65 | Range offered: 1.3 to 2.2 |
| `--lz-ms-measure` | 68ch | Max line length of the text column. Range offered: 50 to 90ch |
| `--lz-ms-paragraph-gap` | 0.9em | Set to 0 when first-line indent is on |

Other manuscript defaults:

- First-line indent off, paragraph gap on. Offer a "Book style" toggle that switches to a 1.5em indent with no gap.
- Hanging punctuation and smart quotes on.
- Hyphenation off by default. It hides word boundaries while drafting.
- Headings inside the manuscript use the serif at the same weight with larger size, not the UI sans.

## Rules

- Don't mix the serif into app chrome, or the sans into manuscript text. The split tells the writer what's their work and what's the tool.
- Use weight 600 for emphasis in UI. Avoid 700 and above.
- No text under 11px.
- Sentence case for every UI label, button and menu item.
