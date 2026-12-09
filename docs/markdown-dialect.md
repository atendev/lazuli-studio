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

v0.1.0 column: **yes** means the v0.1.0 editor renders it in live preview and has a command for it. **kept** means v0.1.0 keeps it unchanged and shows it as source.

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
| Task list | not written | `- [ ] item`, `- [x] item` | checklist | kept |
| Scene break | `* * *` on its own line, blank lines around it | any thematic break (`***`, `---`, `___`, spaced forms) | horizontal rule (CommonMark allows the spaces; Obsidian's help shows only `***`) | yes |
| Highlight, default colour | `==text==` | `<mark>text</mark>` | theme highlight | yes |
| Highlight, colour | `==🔵text==` (emoji from the Palette) | `<mark>` with any attributes, as default colour | coloured highlight | kept |
| Link to a Document | `[[Name]]`, `[[Name\|shown text]]`, `[[Name#Heading]]` | Markdown links `[text](path.md)` with `%20` | internal link | yes |
| Link to a Document, name shared | `[[Folder/Name]]` with the shortest path that is unique in the Project | | internal link (see Open checks) | yes |
| Block link | not written in v0.1.0 | `[[Name#^id]]` and ` ^id` block ids | internal link | kept |
| External link | `[text](https://…)` | bare URLs, `<https://…>` | link | yes |
| Image | `![[file.png]]`, `![[file.png\|400]]` for width | `![alt](path)` | embedded image | yes |
| Other embeds | not written | `![[Note]]`, `![[file.pdf]]` | embed | kept |
| Footnote | `^[note text]` inline at the anchor (form to confirm, see Open checks) | `[^id]` with `[^id]: text` anywhere in the Document | footnote in Reading view; source in Live Preview | kept |
| Annotation | `%%note%%` | multi-line `%%` blocks | hidden in Reading view, shown while editing | kept |
| Annotation colour (ext) | `%%🔵 note%%` | | emoji visible while editing | kept |
| Comment (ext) | `==anchor==%%note%%`, coloured `==🔵anchor==%%note%%` | | anchor highlighted; note hidden in Reading view | kept |
| Named styles | built-in styles only, written as the Markdown above | | as above | yes (built-in only) |
| Frontmatter | owned by the project format ticket | | Properties | kept |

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

An Annotation is Obsidian's comment, `%%note%%`, and may span lines. A `%%` pair on lines of its own is a block Annotation. An Annotation may carry a colour: one Palette emoji and one space at the start of the note, `%%🔴 too abrupt?%%`. No emoji means the default colour. Anything else at the start is part of the note.

### Text inside a note

Obsidian closes a comment at the first `%%` after the opening one and has no escape. Lazuli writes note text so that rule always finds the right end:

- A `%%` inside the note is written `%\%`. Lazuli shows it as `%%`. This is Lazuli's own encoding, not an Obsidian escape; Obsidian shows `%\%` as written while editing.
- A note that starts or ends with `%` gets one space between that `%` and the delimiter: a note `50%` is written `%%50% %%`, not `%%50%%%`. When reading, Lazuli drops one space that sits between a delimiter and a `%`.
- A note from elsewhere that contains `%%` ends at the first `%%`, as in Obsidian.

## Emphasis inside HTML

Obsidian does not render Markdown inside HTML tags. Lazuli writes underline as the innermost mark: `**<u>text</u>**`, not `<u>**text**</u>`.

## Footnotes

Lazuli writes inline footnotes, `^[note text]`, at the anchor. Nothing needs renumbering, and splitting or merging Documents cannot create clashing ids. Obsidian renders inline footnotes in Reading view only. Reference footnotes (`[^id]` and `[^id]: text`) from other tools are read and kept as written. Converting one form to the other is a command for a later version.

## Links between Documents

- Lazuli writes Obsidian's shortest form, `[[Name]]`, where Name is the Document's file name without `.md`.
- When two Documents in the Project share a name, Lazuli writes the shortest folder path from the Project folder that makes the link unique, such as `[[Part 2/Chapter 1]]`.
- Resolution, in order: an exact path from the Project folder, then a unique file name in the Project, then a unique path ending. A link that matches nothing is shown as a missing link and kept.
- When Lazuli renames or moves a Document, it updates the links to it in the Project's Documents. It edits only the link text. This is part of v0.1.0 rename.
- Heading links `[[Name#Heading]]` and display text `[[Name|text]]` follow Obsidian.

## Images

Lazuli writes `![[file.png]]`, with `|400` for a width in pixels. Where the attachment file lives is set by the project format ticket. Export turns embeds into standard images.

## Named styles

v0.1.0 has built-in styles only: the headings, block quote, emphasis, strong, underline, strikethrough and code above. There are no custom paragraph or character styles. Import maps each custom Scrivener style to the nearest built-in style and lists it in the import report. Custom styles are a later decision.

## Compile and export

Annotations and Comments are left out of compile by default and footnotes are kept, as in Scrivener (scriv-spec ANN-R6). Export removes Palette emoji from highlights and turns `<u>`, highlights and Obsidian embeds into the target format's own forms.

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
- Obsidian resolves a partial-path link such as `[[Part 2/Chapter 1]]` when the Project sits deep inside a vault.
- Obsidian's rename link update leaves the Lazuli forms intact.
- A note containing `%\%`, or written as `%%50% %%`, stays one comment in Obsidian and does not end early.
- `* * *` with spaces renders as a rule. CommonMark allows it (https://spec.commonmark.org/0.31.2/#thematic-breaks); Obsidian's help shows only the unspaced forms.
- Obsidian's help says inline footnotes render in Reading view only, but the fetched page did not show their syntax. Confirm `^[note text]` is the form Obsidian reads. If it is not, footnotes fall back to reference form `[^1]` with stable numbers, and the ticket goes back to the user.
