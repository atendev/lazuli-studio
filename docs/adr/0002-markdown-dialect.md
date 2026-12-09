# 0002. Manuscript features use Obsidian syntax, with two small extensions

Date: 2026-12-09. Status: accepted.

## Context

ADR 0001 made a Project a folder of Markdown files that can sit in an Obsidian vault. Scrivener features that plain Markdown lacks (comments, coloured highlights, underline, named styles) need a syntax. Obsidian may rewrite any file at any time, so anything kept outside the text, such as comment ranges stored as offsets in `.lazuli/`, would drift out of place. The editor is CodeMirror 6 with live preview, which keeps unchanged lines byte for byte, so Lazuli can read many forms without rewriting them.

## Decision

Every feature lives in the Document's Markdown text. Lazuli reads the common variants and writes one form, following Obsidian wherever Obsidian has a form. The full table is `docs/markdown-dialect.md`. The choices worth recording:

- **Comments are `==anchor==%%note%%`.** A highlight followed directly by an Obsidian comment. It is all Obsidian syntax, so the anchor shows highlighted and the note is hidden in Reading view. We rejected an HTML `<mark class>` anchor (noisier source), point-only comments (Scrivener comments would lose their range) and footnote-style comments (they look like real footnotes in Obsidian).
- **Colours are Obsidian's six emoji highlight colours**, `==🔵text==`. A Comment takes its anchor's colour, and an Annotation takes a leading emoji, `%%🔵 note%%`. We first chose `<mark class="lz-blue">`, believing Obsidian had no coloured highlights; its help page showed otherwise, and the user switched. Fixed hex colours were rejected because they look wrong in dark mode.
- **Underline is `<u>`**, which Obsidian's HTML help uses as its example.
- **Footnotes are inline**, `^[note]`. Splitting and merging Documents never renumbers them or makes ids clash.
- **Scene breaks are written `* * *`.** `---` can turn the line above into a heading or read as frontmatter.
- **No custom named styles yet.** Only the styles Markdown already has.

## Consequences

- Lazuli must parse Obsidian's syntax itself: wikilinks, embeds, `%%` comments, `==` highlights with colour emoji, callouts, inline footnotes and the Comment pairing. No CodeMirror package ships these.
- A writer in Obsidian who types a comment straight after a highlight creates a Comment. That is intended.
- Older Obsidian versions and other Markdown apps show the colour emoji as a character.
- The Scrivener importer loses exact highlight colours (nearest Palette colour), custom styles (nearest built-in style) and revision marks. The import report lists each.
- Custom named styles need their own decision later, and must also degrade to readable text in Obsidian.
