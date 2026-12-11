# Lazuli Markdown dialect

This page says which Markdown Lazuli reads and writes for each manuscript feature. Decided in the Markdown dialect ticket (`.plan/maps/alpha-planning/tickets/005-markdown-dialect.md`), 2026-12-09. The reasons are in `docs/adr/0002-markdown-dialect.md`. A sample file with every feature is `.plan/maps/alpha-planning/assets/005-dialect-sample.md`. Obsidian evidence is in `.plan/maps/alpha-planning/assets/005-obsidian-rendering.md`.

## Ground rules

1. **The text is the document.** Every feature lives in the Markdown text of its Document. Nothing is kept as offsets or ranges in `.lazuli/`, because Obsidian may rewrite a file at any time.
2. **Read every common form, write one form.** The "Writes" column is what Lazuli produces when the writer uses a command. The "Also reads" column lists forms Lazuli understands in files from elsewhere.
3. **Never rewrite what the writer did not touch.** Lazuli does not normalise a file to its own forms. An `_italic_` from Obsidian stays `_italic_` until the writer edits it.
4. **Unknown syntax is kept.** A form Lazuli does not understand (a Dataview query, a math block, a tag, an unknown callout type) is kept byte for byte and shown as source.
5. **Obsidian first.** Where Obsidian has a syntax, Lazuli uses it. Lazuli extensions are marked **(ext)** and each one degrades to something readable in Obsidian.
6. **Not rendered still means kept.** A feature outside v0.1.0 shows as plain Markdown source in the v0.1.0 editor, and saving never changes it.

## Feature table

v0.1.0 column: **yes** means the v0.1.0 editor renders it in live preview and has a command for it. **kept** means v0.1.0 keeps it unchanged and shows it as source. Where a kept form is built on a rendered one, the cell says which part renders and which part shows as source; the rules are under [Kept forms in v0.1.0](#kept-forms-in-v010).

| Feature | Writes | Also reads | Obsidian shows | v0.1.0 |
|---|---|---|---|---|
| Italic | `*text*` | `_text_` | italic | yes |
| Bold | `**text**` | `__text__` | bold | yes |
| Bold italic | `***text***` | `**_text_**`, `___text___` and mixes | bold italic | yes |
| Strikethrough | `~~text~~` | | struck through | yes |
| Inline code | `` `text` `` | longer backtick runs | code | yes |
| Underline | `<u>text</u>` | | underline (Obsidian's HTML help uses `<u>` as its example) | yes |
| Headings | `# ` to `###### ` (ATX) | setext (`===`, `---` under a line) | headings | yes |
| Block quote | `> text` | lazy continuation lines | block quote | yes |
| Callout | not written in v0.1.0 | `> [!type] title` | callout box | kept, shown as a block quote with its `[!type]` line visible |
| Bullet list | `- item` | `* item`, `+ item` | list | yes |
| Numbered list | `1. item` | `1) item`, any start number | list | yes |
| Task list | not written | `- [ ] item`, `- [x] item`, numbered tasks | checklist | kept: renders as a list item with `[ ]` or `[x]` shown as text, no checkbox |
| Scene break | `* * *` on its own line, blank lines around it | any thematic break (`***`, `---`, `___`, spaced forms) | horizontal rule (CommonMark allows the spaces; Obsidian's help shows only `***`) | yes |
| Highlight, default colour | `==text==` | `<mark>text</mark>`, and `<mark>` with any attributes (class, style), as default colour | theme highlight | yes |
| Highlight, colour | `==🔵text==` (emoji from the Palette) | | coloured highlight | kept: renders as a default highlight with the emoji shown as a character |
| Link to a Document | `[[Name]]`, `[[Name\|shown text]]`, `[[Name#Heading]]` | Markdown links `[text](path.md)` with `%20` | internal link | yes |
| Link to a Document, name shared | `[[Folder/Name]]`: the shortest path ending that is unique in the Project (see [Links](#links-between-documents)) | longer path endings, full paths from the Project folder | internal link (see Open checks) | yes |
| Block link | not written in v0.1.0 | `[[Name#^id]]` and ` ^id` block ids | internal link | kept: the link renders and opens the Document, without jumping to the block; a ` ^id` at the end of a paragraph shows as source |
| External link | `[text](https://…)` | bare URLs, `<https://…>` | link | yes |
| Image | `![[file.png]]`, `![[file.png\|400]]` for width | `![alt](path)`, `![alt\|400](path)` | embedded image | yes, for image files in the Project; a missing file or a remote `https://` image is kept, shown as source (see [Live preview](#live-preview-in-v010)) |
| Other embeds | not written | `![[Note]]`, `![[file.pdf]]`, any embed whose target is not an image file | embed | kept, shown as source |
| Footnote | `^[note text]` inline at the anchor (form to confirm, see Open checks) | `[^id]` with `[^id]: text` anywhere in the Document | footnote in Reading view; source in Live Preview | kept, shown as source (marker and definition lines) |
| Annotation | `%%note%%` | multi-line `%%` blocks | hidden in Reading view, shown while editing | kept, shown as source; only a closed `%%…%%` pair counts (see [Live preview](#live-preview-in-v010)) |
| Annotation colour (ext) | `%%🔵 note%%`; block form opens with `%%🔵` on its own line | | emoji visible while editing | kept, shown as source |
| Comment (ext) | `==anchor==%%note%%`, coloured `==🔵anchor==%%note%%` | | anchor highlighted; note hidden in Reading view | kept: the anchor renders as a highlight (as the two highlight rows say) and the `%%note%%` shows as source |
| Table | not written | GFM pipe tables | table | kept, shown as a source block |
| Named styles | built-in styles only, written as the Markdown above | | as above | yes (built-in only) |
| Frontmatter | owned by the project format ticket | | Properties | kept |

## Kept forms in v0.1.0

Some kept forms are built from forms v0.1.0 renders. v0.1.0 renders the part it knows and shows the rest as source, so the writer sees every character that is not rendered:

- **Coloured highlight.** `==🔵text==` is a valid `==text==`, so v0.1.0 renders a default-colour highlight with the emoji inside it as a character. Palette colours render after v0.1.0.
- **Comment.** The anchor renders as a highlight, by the rule above. The `%%note%%` after it shows as source, as every Annotation does in v0.1.0. v0.1.0 has no margin view.
- **Task list.** Renders as a bullet or numbered list item. The `[ ]` or `[x]` shows as text after the marker. There is no checkbox to click.
- **Callout.** Renders as a block quote with its `[!type] title` line shown as text.
- **Block link.** `[[Name#^id]]` renders as a link and opens the Document at its top.

Nesting follows one rule. A rendered form inside a kept form shows as source, because the kept form's whole span is source: `%%a **bold** note%%` shows every character. A kept form inside a rendered form shows as source inside the rendered form: `**bold ^[note]**` renders bold, with `^[note]` as plain characters. Saving never changes either.

## Live preview in v0.1.0

Decided in the Live preview scope ticket (`.plan/maps/alpha-planning/tickets/014-live-preview-scope-v010.md`), 2026-12-09. The editor is CodeMirror 6 live preview: the editor's document is the file's text, and rendering only decorates it. How each part looks is in `design-system/components.md` under Editor. The approved mock is `.plan/maps/alpha-planning/assets/014-live-preview-mock.html`.

### The partial rule

These rules decide what renders and what shows as source, for every form in this page and every form it does not list:

1. **Whole constructs only.** A construct renders only if v0.1.0 recognises the whole construct, judged on the parse tree and never on a guess. When the parse is ambiguous, the span shows as source.
2. **Known part renders, extra characters stay.** A kept form that is a rendered construct plus extra characters renders as that construct, and the extra characters show as source in place: `==🔵x==`, `- [ ] x`, `> [!note] title`.
3. **Inside a kept span, everything is source.** That includes syntax that would render elsewhere.
4. **A kept form inside a rendered construct** shows as source inside it.
5. **Only rendered markers hide.** Hiding at the cursor applies to the markers of rendered constructs: inline marks per element, line marks per line. Source text never hides.
6. **The cursor never moves other lines.** The cursor may change only which markers hide. It never changes the layout of another line, so nothing on the page jumps while the writer types or moves.
7. **An embed is its own construct,** not a link with a `!`. A non-image embed shows whole as source.
8. **Unedited saves are byte-identical.** Rendering never changes the file.

Hovering a kept span shows a short tooltip: "Kept as written. Lazuli does not render this yet." Frontmatter does not get it.

### Forms in detail

- **Lists.** Off the cursor line, `-`, `*` and `+` show as a bullet. Numbers show exactly as written and are never renumbered, since the number is text in the file. Each level gets a hanging indent, and continuation lines align under the item text. Commands: toggle bullet list, toggle numbered list, Enter continues the list (Enter on an empty item ends it), Tab and Shift-Tab indent and outdent. Tab writes the indentation the Document already uses, taken from its first indented list line, and a tab character when there is none. Existing lines are never re-indented. The keys for every command are in [formatting-shortcuts.md](formatting-shortcuts.md).
- **Images.** An image file in the Project renders as a block under its line, at the `|N` width capped at the text column. With the cursor on the line, the source shows and the image keeps its place and height. A missing file shows as source with the missing-link style. A remote `https://` image shows as source: v0.1.0 fetches nothing from the network for a Document.
- **`%%` Annotations.** Only a closed `%%…%%` pair counts. An unclosed `%%` is plain text, so typing `%%` never turns the rest of the Document into source. This differs from Obsidian, which comments out to the end of the file; it changes only the display. A closed multi-line block shows whole as a source block.
- **Tables** show as a source block. Rendering them is later.

| Form | v0.1.0 |
|---|---|
| Fenced code block | renders as code; the fence lines show while the cursor is inside; no command |
| Indented code block | kept, shown as source in the manuscript text style (CommonMark would make it code; indented prose from imports is common in manuscripts) |
| Math `$x$`, `$$` blocks | kept, shown as source (blocks as a source block) |
| Tags `#tag` | kept, shown as source |
| Inline HTML other than `<u>` and `<mark>`, HTML blocks, HTML comments | kept, shown as source |
| Hard line break (two trailing spaces, trailing `\`) | the break shows; a trailing `\` stays visible |
| Backslash escape `\*` | the character renders as text; the `\` hides off the cursor like a marker |
| Setext heading | the text renders as a heading; the `===` or `---` line stays visible as a marker |
| Reference link `[text][id]` | renders as a link; the `[id]: url` definition line shows as source |
| Bare URL, `<https://…>` | renders as a link |
| Link to a missing Document | renders in the missing-link style; clicking shows a status message |
| Frontmatter | a "Properties" pill; clicking it or moving the cursor into it shows the YAML as source; no form editor |

## Palette

The Palette is Obsidian's six highlight colours, each marked by an emoji: 🔴 red, 🟠 orange, 🟡 yellow, 🟢 green, 🔵 blue, 🟣 purple. No emoji means the default colour, which the theme sets. The design system defines a light and a dark colour for each, plus the default.

- A coloured highlight is `==` then the emoji then the text: `==🔵check this fact==`. Lazuli hides the emoji when it renders the highlight.
- An emoji that is not one of the six is ordinary text inside a default highlight.
- Older Obsidian versions and other Markdown apps show the emoji as a character inside the highlight, which is still readable.
- A `<mark>` from elsewhere reads as a default highlight and is kept as found.
- Import maps each Scrivener highlight colour to the nearest Palette colour and lists the change in the import report.

## Lazuli extensions

Lazuli adds two things to Obsidian's syntax. Both are made only of Obsidian syntax, so Obsidian shows them without help.

### Comments

A Comment is a note attached to a range of text. It is written as a highlight with an Obsidian comment straight after it, with nothing between them:

```
The ==🔵letter from Paris==%%date it before chapter 3%% lay on the desk.
```

- The anchor is always a `==…==` highlight, and its colour is the Comment's colour. A `<mark>` followed by `%%` is a highlight and then an Annotation.
- Any space or character between the closing `==` and the `%%` makes them a highlight and an Annotation.
- Lazuli shows the anchor highlighted and the note in the margin. Obsidian shows the anchor highlighted and hides the note in Reading view.
- A writer in Obsidian who highlights text and types a comment right after it has made a Comment. That is intended.

### Annotation colours

An Annotation is Obsidian's comment, `%%note%%`, and may span lines. A `%%` pair on lines of its own is a block Annotation. An Annotation may carry a colour: one Palette emoji and one space at the start of the note, `%%🔴 too abrupt?%%`. A block Annotation carries its colour on the opening line, which is `%%` followed straight away by the emoji and nothing else, `%%🔴`; its note starts on the next line. No emoji means the default colour. Anything else at the start is part of the note.

### Text inside a note

Obsidian closes a comment at the first `%%` after the opening one and has no escape. Lazuli encodes note text so that the written body never holds two `%` side by side and never touches a delimiter with a `%`. Then Obsidian's rule always finds the right end. This is Lazuli's own encoding, not an Obsidian escape; Obsidian shows the encoded text as written while editing.

The encoding applies to the whole body between the delimiters. For a coloured Annotation the body includes the colour emoji and its space, which are added first, so `%%🔴 %x%%` needs no padding.

Writing, in this order:

1. **Backslashes before a `%` are doubled.** Every run of `\` directly before a `%` is written twice as long. A literal `%\%` in a note is written `%\\%`.
2. **Adjacent `%` get a separator.** One `\` goes between every two `%` that are side by side. `%%` is written `%\%`; `%%%` is written `%\%\%`.
3. **Padding at the ends.** If the note starts with optional spaces and then a `%`, one space goes after the opening `%%`. If it ends with a `%` and optional spaces, one space goes before the closing `%%`. A note `50%` is written `%%50% %%`, not `%%50%%%`.

Reading reverses it:

1. If the body starts with one or more spaces and then a `%`, one space is dropped. If it ends with a `%` and one or more spaces, one space is dropped.
2. Each run of `\` directly before a `%` is decoded. A single `\` with a `%` directly before it is a separator and is dropped. An even run is halved. `%\%` reads `%%`, `%\%\%` reads `%%%`, `%\\%` reads `%\%`.
3. Any other run, such as an odd run with no `%` before it, cannot come from Lazuli and is shown as written. If the writer edits that note, it is encoded from what is shown.

Examples, note text then written form: `50%` → `%%50% %%`; `a%%b` → `%%a%\%b%%`; `a%%%b` → `%%a%\%\%b%%`; `a%\%b` → `%%a%\\%b%%`; ` %x` → `%%  %x%%`.

A note from elsewhere that contains `%%` ends at the first `%%`, as in Obsidian.

## Emphasis inside HTML

Obsidian does not render Markdown inside HTML tags. Lazuli writes underline as the innermost mark: `**<u>text</u>**`, not `<u>**text**</u>`.

## Footnotes

Lazuli writes inline footnotes, `^[note text]`, at the anchor. Nothing needs renumbering, and splitting or merging Documents cannot create clashing ids. Obsidian renders inline footnotes in Reading view only. Reference footnotes (`[^id]` and `[^id]: text`) from other tools are read and kept as written. Converting one form to the other is a command for a later version.

## Links between Documents

- Lazuli writes Obsidian's shortest form, `[[Name]]`, where Name is the Document's file name without `.md`.
- When two Documents in the Project share a name, Lazuli writes the shortest **path ending** that is unique in the Project: the file name plus as few of its parent folders as needed, counted from the file upwards. With `Draft/Part 1/Chapter 1.md` and `Draft/Part 2/Chapter 1.md`, the link is `[[Part 2/Chapter 1]]`, not `[[Draft/Part 2/Chapter 1]]`. If no path ending is unique short of the full path, the link is the full path from the Project folder.
- Resolution, in order: an exact full path from the Project folder, then a unique file name in the Project, then a unique path ending in the Project. So a full path Lazuli writes always reaches its own Document, even when it is also the ending of a deeper path: with `A/B.md` and `X/A/B.md`, `[[A/B]]` is `A/B.md` and `[[X/A/B]]` is the other. A link that still matches more than one Document resolves to the one with the shortest path, then the first path in code-point order, and is flagged as ambiguous. A link that matches nothing is shown as a missing link and kept.
- Uniqueness counts only the Project's Documents. Obsidian resolves against the whole vault, so a name shared with a note outside the Project can resolve differently there (see Open checks).
- Heading links `[[Name#Heading]]` and display text `[[Name|text]]` follow Obsidian.

### Rename and move (v0.1.0)

When Lazuli renames or moves a Document, it updates every link to it in the Project's Documents:

- In a wikilink or embed it replaces only the target, the part before any `#` or `|`. It keeps `#Heading`, `#^id` and `|display text` as written, and keeps the link a wikilink.
- In a Markdown link `[text](path.md)` it replaces the path, with spaces as `%20`, and keeps the text and any `#heading`.
- The new target follows the writing rules above: `[[New name]]`, or the shortest unique path ending if the new name is shared.
- If the new name clashes with another Document's name, Lazuli also rewrites the links to that other Document to their shortest unique path endings, so no link changes target.
- Lines with no link to the renamed Document are not touched.

## Images

Lazuli writes `![[file.png]]`, with `|400` for a width in pixels. Where the attachment file lives is set by the project format ticket. Export turns embeds into standard images.

## Named styles

v0.1.0 has built-in styles only: the headings, block quote, emphasis, strong, underline, strikethrough and code above. There are no custom paragraph or character styles. Import maps each custom Scrivener style to the nearest built-in style and lists it in the import report. Custom styles are a later decision.

## Compile and export

Annotations and Comments are left out of compile by default and footnotes are kept, as in Scrivener (scriv-spec ANN-R6). Leaving out an Annotation removes the whole `%%…%%`; a block Annotation goes with its lines. Leaving out a Comment removes its `%%note%%` and its `==` markup and colour emoji, and keeps the anchor words as plain text: `The ==🔵letter==%%date it%% lay` compiles to `The letter lay`. Export removes Palette emoji from highlights and turns `<u>`, highlights and Obsidian embeds into the target format's own forms.

## Scrivener import mapping (v0.2.0)

| Scrivener | Lazuli |
|---|---|
| Italic, bold, strikethrough, underline | the forms above |
| Highlight in any colour | nearest Palette colour; report lists the change |
| Inline annotation | Annotation `%%note%%`, colour as the nearest Palette emoji |
| Linked comment | Comment `==anchor==%%note%%`, colour on the anchor |
| Inline or linked footnote | `^[note]` |
| Scrivener link to a document | `[[Name]]` |
| Custom named style | nearest built-in style; report lists it |
| Revision marks | plain text; report lists them |

## Open checks

Obsidian's help confirms: the six emoji highlight colours, `%%` comments hidden in Reading view, inline footnotes in Reading view only, `***` `---` `___` as rules, `<u>` as an HTML example, and no Markdown inside HTML. It states no Obsidian version for coloured highlights.

Every form stays readable even in the worst case: if Obsidian strips `<u>`, the words show as plain text; if a version lacks coloured highlights, the emoji shows inside a normal highlight; an Annotation's emoji shows only while editing. These need real Obsidian and are tracked in the Dialect check in Obsidian ticket:

- Which Obsidian version first renders emoji highlight colours, in Reading view and Live Preview.
- `==🔵anchor==%%note%%` renders as a coloured highlight with a hidden note.
- Obsidian resolves a path-ending link such as `[[Part 2/Chapter 1]]` to the same Document when the Project sits deep inside a vault, and when a note outside the Project shares the name.
- Obsidian's rename link update leaves the Lazuli forms intact.
- A note containing `%\%`, `%\%\%` or `%\\%`, or written as `%%50% %%`, stays one comment in Obsidian and does not end early. The encoding itself was checked by script: every note of up to seven characters drawn from `%`, `\`, space and a letter decodes to itself and holds no `%%` in its body.
- `* * *` with spaces renders as a rule. CommonMark allows it (https://spec.commonmark.org/0.31.2/#thematic-breaks); Obsidian's help shows only the unspaced forms.
- Obsidian's help says inline footnotes render in Reading view only, but the fetched page did not show their syntax. Confirm `^[note text]` is the form Obsidian reads. If it is not, footnotes fall back to reference form `[^1]` with stable numbers, and the ticket goes back to the user.
