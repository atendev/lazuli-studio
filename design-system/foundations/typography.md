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

## Bundled fonts (shipped by ticket 092)

v0.1.0 names Inter and Literata but ships no font file, so every writer sees a system fallback (Noto Sans and Noto Serif or DejaVu on Linux, Georgia on macOS and Windows). Decision: **bundle all three faces, keep Inter, Literata and JetBrains Mono.** Replacing them would save at most 1 MB and give up Literata's optical sizes and real italics, the reasons it was picked.

Source: the `@fontsource-variable` npm packages (OFL-1.1), pinned in `apps/desktop/package.json`. Vite copies the woff2 files into the bundle. Each package splits a face by script with `unicode-range`, so the webview loads only the files a Document needs.

| Face | Package and CSS | Axes | Files | Bundle size | Latin file |
|---|---|---|---|---|---|
| Inter | `@fontsource-variable/inter` 5.3.2, `wght.css` | wght 100 to 900 | upright only, 7 scripts | 219 KB (218,840 B) | 48 KB |
| Literata | `@fontsource-variable/literata` 5.3.1, `opsz.css` and `opsz-italic.css` | wght 200 to 900, opsz 7 to 72 | upright and italic, 7 scripts | 746 KB (746,468 B) | 110 KB, italic 113 KB |
| JetBrains Mono | `@fontsource-variable/jetbrains-mono` 5.3.1, `wght.css` | wght 100 to 800 | upright only, 6 scripts | 86 KB (86,244 B) | 40 KB |
| Total | | | | **1.05 MB** | **199 KB at first paint** |

- Inter and JetBrains Mono ship upright only: the UI never sets italic, and Markdown source is shown upright. Literata ships the `opsz` files rather than `wght` (355 KB) because its optical sizes are part of why it was picked; manuscript sizes run from 14 to 28px and headings go larger.
- The three Latin uprights are preloaded by `preloadLatinFonts()` in `src/fonts.ts`, which adds the `<link rel="preload">` tags from Vite `?url` imports. Vite does not rewrite a package path written in `index.html`.
- Keep `font-optical-sizing: auto` (the default) on the manuscript.
- Fallback stacks, used only if a file fails to load or a script is not covered:
  - UI: `"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", "Noto Sans", sans-serif`
  - Manuscript: `"Literata Variable", "Literata", "Source Serif 4", "Noto Serif", Georgia, serif`
  - Mono: `"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, "SF Mono", Menlo, "DejaVu Sans Mono", monospace`
- Scripts not covered (CJK, Arabic, Hebrew, Devanagari and others) fall through to the system face per character. That is expected; the font picker covers writers who want one face throughout.
