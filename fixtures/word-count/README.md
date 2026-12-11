# Word count fixtures

Markdown Documents with the word count a reader would see. The UI counter (`apps/desktop/src/wordCount.ts`) passes all of them today. The core counter that arrives with the outline and targets has to pass the same files, and a parity test is added then.

The expected count is in the file name: `<case>.<count>.md`. Counts are written by hand, never produced by a counter. A test copies nothing and writes nothing here.

## Rules

A word is counted from the Document as the reader sees it.

- **Skipped.** The frontmatter, Markdown marks (`#`, `*`, `>`, list markers and numbers, task boxes `[ ]` and `[x]`, backticks, `==`, `~~`, `<u>`), link targets and titles, reference labels, link reference definitions (`[ref]: url`), the code fence's language word, HTML tags and comments, `[^id]` footnote markers, and the whole of `%%…%%` (inline or block). Only a closed `%%…%%` pair is an Annotation; an unclosed `%%` is plain text.
- **Counted.** Heading, paragraph, list, quote, table cell and code text. Link text (`[text](url)`, `[text][ref]`). A wikilink's shown text: `[[Name|shown]]` counts `shown`, and `[[Name]]` or `[[Name#Heading]]` counts what the editor shows, which is the whole inside (`Name` and `Heading` are two words). The anchor of `==anchor==%%note%%`. The text of an inline footnote `^[text]` and of a `[^id]: text` definition line. Tables count their cell text as source; the pipes and the dashes are not words.
- **Images and embeds.** `![alt](path)` and `![[file]]` count nothing, not even the alt text.
- **Bare URLs** and `<https://…>` count as one word each.
- **Marks join, gaps split.** A mark that is cut out leaves its neighbours joined: `foo**bar**baz` and `foo%%note%%bar` are one word each. Cutting out an image, a list marker or a task box leaves a gap, so the words beside it stay two.
- **What a word is.** A run of letters, digits and combining marks. It may hold an apostrophe (`'` or `’`) or a hyphen (`-`, U+2010, U+2011) between letters or digits, and a point or comma between digits: `well-known`, `don’t`, `1,000.50` and `3.14` are one word each. An em dash (U+2014), an en dash (U+2013), an underscore and every other punctuation mark split words and are not words. Emoji and symbols are never words.
- **CJK.** Each Han, Hiragana and Katakana character is one word, as in a word processor. Hangul and every other script follow the run rule above, so a Hangul word is one word. Scripts written without spaces (Thai, for example) count as one word per run of letters.
- **Line endings.** `\n` and `\r\n` count the same.
- **Entities.** `&amp;` and its kin count as the letters they are written with. The counter does not decode them.
