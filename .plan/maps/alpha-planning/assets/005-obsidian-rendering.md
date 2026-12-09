# Obsidian rendering: inline HTML, comments, footnotes

## Findings

- [official] `%%text%%` comments: "only visible in Editing view"; "Obsidian hides all of it in Reading view." Use `<!-- -->` to hide text in other apps. https://obsidian.md/help/Editing+and+formatting/Basic+formatting+syntax
- [official] Highlights `==text==`: six colors via emoji right after opening `==`; no emoji uses theme default. Live Preview shows color swatch on cursor. https://obsidian.md/help/Editing+and+formatting/Basic+formatting+syntax
- [official] Inline footnotes "only work in reading view, not in Live Preview." https://obsidian.md/help/Editing+and+formatting/Basic+formatting+syntax
- [official] External image size: `|640x480` goes in the alt text, `![alt|640x480](https://…)`, not on the link destination; width alone (`|100`) keeps aspect ratio. Table example uses `![[Engelbart.jpg|100]]`. https://obsidian.md/help/Editing+and+formatting/Basic+formatting+syntax and https://obsidian.md/help/Editing+and+formatting/Advanced+formatting+syntax
- [official] Horizontal rule: three or more `***`, `---` or `___` on own line. https://obsidian.md/help/Editing+and+formatting/Basic+formatting+syntax
- [official] `%%` comments, `==` highlights, `[^id]` footnotes are Obsidian-specific; "Other Markdown apps may show them as plain text." https://obsidian.md/help/obsidian-flavored-markdown
- [official] "Obsidian does not render Markdown syntax inside HTML elements." Markdown such as `**bold**` is not processed inside `<div>`, `<span>`, `<table>` or other tags. https://obsidian.md/help/obsidian-flavored-markdown
- [official] HTML page shows `<u>Example</u>` as underline example; also names `<span>`, `<div>`, `<s>`, `<a>`, `<table>`, `<iframe>`. "Span and div tags can be used to apply custom classes from a CSS snippet." Does not list all tags, does not say whether attributes are kept, does not mention `<mark>`, does not compare Reading view and Live Preview. https://obsidian.md/help/Editing+and+formatting/HTML+content
- [official] `<br>` and `&nbsp;` work in paragraphs. https://obsidian.md/help/Editing+and+formatting/Basic+formatting+syntax
- [forum-user] Sanitizing: user joethei (role not stated): "HTML gets sanitized for security reasons, you can't disable that." Thread does not list kept or stripped tags or attributes. https://forum.obsidian.md/t/how-to-disable-html-sanitizing/102526
- [forum-user] Comments "only exist in editing modes" per several users; Reading-mode support requested. No staff reply. https://forum.obsidian.md/t/comments-in-reading-mode/55613
- [forum-user] Nested comments: reporter ja5ht1 (Feb 2025, no staff reply) says `%%` inside a multi-line `%%` comment makes Reading view "bungle" markers and show commented text. Live Preview not described. https://forum.obsidian.md/t/comments-inside-multiline-comments-break/96246
- [forum-user] No documented escape for `%%` in comment bodies found. Only a backslash workaround for `%%` in link/image titles (snippet only). https://forum.obsidian.md/t/comments-double-percent-in-link-image-title-incorrectly-start-commenting-area/100048
- [forum-user] Classed `<mark class="green">` used as community workaround (Moonbase59, no staff role). Does not confirm `class` survives sanitizing or how it renders. https://forum.obsidian.md/t/compatible-highlighting-with-more-colors-and-fast/19378

## Inference (untested)

- [inference] `<mark>**bold**</mark>`: official says Markdown is not processed inside HTML, so expect literal `**`.
- [inference] `==x==%%y%%`: no documented issue; both inline tokens should parse independently.
- [inference] `![[image.png|400]]` width in Live Preview: not stated; wikilink width form is supported by the table example.
- [inference] `* * *` with spaces: not documented; `***` form is documented.

## Gaps

- `<mark>` allowed and `class` kept by sanitizer: not in any official page. Needs a vault test in Reading and Live Preview.
- `<u>` Reading vs Live Preview: no mode difference stated.
- `%%` escape inside comment bodies: none documented.
- `==x==%%y%%` adjacency: not tested.
- Inline footnote `^[note]` syntax: fetched text confirms Reading-view-only but does not show `^[...]` syntax.
- Markdown inside inline HTML: official says no; not tested with `<mark>`.
- `* * *` spacing: undocumented.
- help.obsidian.md redirects to obsidian.md/help; `/help/Obsidian+Flavored+Markdown` returned Not Found, so lowercase slug was used.
