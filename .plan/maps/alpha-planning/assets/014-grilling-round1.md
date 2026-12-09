# 014 live preview scope: grilling round 1 (auto mode)

Grilling subagent (sonnet) decisions, 2026-12-09. Visual choices go to the user via the mock (`014-live-preview-mock.html`, https://claude.ai/artifact/9p94WhB157ZbNFu1qawrHU).

- Q1 Tables: kept, shown as source as a block; render later. New dialect row.
- Q2 Lists: `-`/`*`/`+` show a bullet glyph off the cursor line; numbers shown as written, never renumbered; hanging indent; continuation lines align. Commands: toggle bullet, toggle numbered, Enter continues (empty item + Enter ends), Tab/Shift-Tab. Tab writes the indentation the Document already uses (first indented list line), else a tab character; never re-indent existing lines.
- Q3 Images: `![[a.png]]` and `![alt](rel.png)` render as a block under the line, width from `|N` capped at the column; cursor on line shows source, image keeps its place and reserves its height. Missing file: source with missing-link styling. Remote `https` images: source (no network fetch). Non-image embeds: whole span source.
- Q4 `%%`: only closed pairs count; unclosed `%%` is plain text (deliberate difference from Obsidian, display only). Multi-line blocks are wholly source.
- Q5 Other forms: fenced code renders as code (fences at cursor), no command; indented code is kept as source in the normal text style (departure from CommonMark, display only); math, tags, other inline/block HTML, HTML comments, link reference definitions: source; hard breaks natural, backslash visible; escapes render the char, backslash hides off cursor; setext heading text renders, underline line stays visible as a marker; reference links and bare/autolinks render; frontmatter = Properties pill, YAML source on click or cursor entry; missing wikilink = "missing" style, click gives a status message.
- Q6 Partial rule: accepted with amendments (ambiguous parse shows as source; cursor may change only marker hiding, never other lines' layout; "unedited saves are byte-identical").
- Q7 Hint: hover tooltip on kept spans only, "Kept as written. Lazuli does not render this yet."; not on frontmatter.
