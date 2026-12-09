---
title: Dialect sample
---

# The harbour

This sample holds every form in `docs/markdown-dialect.md`. Open it in Obsidian (Reading view and Live Preview) for the Dialect check in Obsidian ticket, and in the editor prototype.

## Emphasis

*Italic*, _italic read form_, **bold**, __bold read form__, ***bold italic***, ~~struck~~, `code`, <u>underlined</u>, **<u>bold underlined</u>**.

## Blocks

> A block quote.
> Second line.

> [!note] A callout, kept as-is in v0.1.0
> Shown as a block quote.

- rope
- tar
  - pitch

1. Arrive
2. Leave

- [ ] task item, kept
- [x] done task, kept

...and the door closed.

* * *

Three days later, the rain stopped.

## Highlights

==Default highlight==, ==🔴red==, ==🟠orange==, ==🟡yellow==, ==🟢green==, ==🔵blue==, ==🟣purple==, *==🟢italic green==*, <mark>a mark tag read from elsewhere</mark>, ==⭐not a Palette emoji==.

## Notes

She opened the door.%%check: was it locked?%%

She left.%%🔴 too abrupt?%%

The ==🔵letter from Paris==%%date it before chapter 3%% lay on the desk.

A default-colour comment: the ==old key==%%who gave it to her?%% fit.

A highlight then a space is not a comment: ==this== %%is an annotation%%.

%%
A block annotation
on its own lines.
%%

%%🟢
A green block annotation.
%%

A note with an escaped pair: %%50%\% of readers skip this%%.

A note ending in a percent sign: %%raise it 50% %%.

A note holding three percent signs in a row: %%a%\%\%b%%.

A note holding a percent, a backslash and a percent: %%a%\\%b%%.

## Footnotes

The ship sank in 1852.^[Some records say 1853.] Nobody survived.

A reference footnote read from elsewhere.[^1]

[^1]: Kept as written.

## Links

See [[Chapter 1]], [[Chapter 1|the fire]], [[Chapter 1#The fire]], [[Chapter 1#^p1]], [[Part 2/Chapter 1]], a [Markdown link](Chapter%201.md), a [web link](https://obsidian.md/help) and a [[Missing document]].

## Images

![[harbour-map.png]]

![[harbour-map.png|400]]

![Harbour map](harbour-map.png)

![Harbour map|400](harbour-map.png)

![[Chapter 1]] is a note embed, kept as source.
