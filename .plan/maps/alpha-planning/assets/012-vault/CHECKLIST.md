# Checklist: Obsidian dialect check

Time: about 15 minutes. You need Obsidian (desktop). Note your Obsidian version first: Settings > About.

## Set up

1. In Obsidian, choose "Open folder as vault".
2. Pick the folder `012-vault` (this folder).
3. Turn on Settings > Files and links > "Automatically update internal links".
4. Keep Settings > Files and links > "New link format" on "Shortest path when possible".

For every form, look at each file in **Live Preview** and then in **Reading view** (the book icon, top right). Report both.

## Form 1: emoji highlight colours (file "1 Emoji highlights")

Look at the six emoji lines.

Report, for Live Preview and for Reading view:
- Is each highlight coloured to match its emoji (red, orange, yellow, green, blue, purple)?
- Is the emoji itself shown or hidden?
- Plus your Obsidian version.

## Form 2: Comment (file "2 Comment")

Look at the plain and the coloured line.

Report, for Live Preview and for Reading view:
- Is the anchor ("letter from Paris") highlighted? In which colour?
- Is the note ("date it before chapter 3") hidden in Reading view?
- Is the note shown in Live Preview when your cursor is on the line? And when it is not?
- Does the text after the comment show normally?

## Form 3: partial-path links (file "Deep/Inside/Project/3 Partial paths")

Open this file from the file explorer. Click each link (Ctrl+click opens it). Say which file it opens. Each link line says which file it should open.

Report, one answer per link:
- `[[Part 1/Chapter 1]]`, `[[Part 2/Chapter 1]]`: do they open the right Part?
- `[[Draft/Part 2/Chapter 1]]`: opens Part 2?
- `[[A/B]]` and `[[X/A/B]]`: do they open the right two files, or does `[[A/B]]` open the wrong one?
- `[[Scene]]` and `[[Draft/Scene]]`: do they open the INSIDE note or the OUTSIDE note?
- `[[Chapter 1]]`: which file opens? Does Obsidian say it is ambiguous or show it as missing?
- Hover over each link: does Obsidian show a preview of the right file?

## Form 4: rename (file "4 Rename test")

Steps:

1. Write down the 8 lines in "4 Rename test" that link to "Rename me" (not the last "Clash" line), as they are now.
2. In the file explorer, rename "Rename me" to "Renamed note".
3. Open "4 Rename test" again (Live Preview, then click into the file to see the source).
4. Move "Renamed note" into the Elsewhere folder and look again.
5. Clash test (this tests only what Obsidian does, not the Lazuli rule): the note "Clash" already exists in `Deep/Inside/Project/Draft`. The last line of "4 Rename test" links `[[Clash]]` and `[[Elsewhere/Scene]]`. Rename "Elsewhere/Scene" to "Clash".

Report:
- Paste the 8 lines as they look after step 2, and again after step 4.
- For each line: was only the name changed, or was `#Part A`, `|shown words`, `#^abc123`, the `!` embed, the Markdown link, the highlight or the `%%note%%` changed or damaged?
- After step 5: what did each of the two links in the last line become, and did Obsidian ask or change any other link?

## Where to report

Write your answers into `.plan/maps/alpha-planning/assets/012-dialect-check.md`, under each form's "Result" heading, or paste them to the agent. Screenshots help but are not needed.
