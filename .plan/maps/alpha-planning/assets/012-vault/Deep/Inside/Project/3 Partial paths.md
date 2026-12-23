# Form 3: partial-path wikilinks

This file sits inside the Project folder, which is three levels down in the vault (`Deep/Inside/Project`).

## Two Documents share a name (Chapter 1), path ending
- [[Part 1/Chapter 1]] should open "Part 1, Chapter 1"
- [[Part 2/Chapter 1]] should open "Part 2, Chapter 1"

## Full path from the Project folder
- [[Draft/Part 2/Chapter 1]] should open "Part 2, Chapter 1"

## A full path that is also the ending of a deeper path
- [[A/B]] should open "A/B"
- [[X/A/B]] should open "X/A/B"

## A name unique in the Project but also used outside it
- [[Scene]] should open "INSIDE the Project" (but Obsidian may pick the other)

## A name shared with a note outside the Project, link written with the ending
- [[Draft/Scene]] should open "INSIDE the Project"

## Name shared with an outside note, ambiguous inside too
- [[Chapter 1]] (three files have this name; see what Obsidian does)
