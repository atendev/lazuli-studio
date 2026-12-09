# Iconography

## Set

Use [Lucide](https://lucide.dev) (ISC license). It is outline-based, has the writing and document icons the binder needs, and its 1.5px stroke matches Inter at small sizes.

| Size | Stroke | Use |
|---|---|---|
| 14px | 1.5px | Binder rows, inline with 12 to 13px text |
| 16px | 1.5px | Toolbar buttons, menu items |
| 20px | 1.5px | Empty states, dialog headers |

## Color

- Icons at rest use `--lz-text-secondary`.
- Hover and pressed states use `--lz-text-primary`.
- A selected or toggled-on icon uses `--lz-accent`.
- Status icons use the matching status color, always next to a word.

## Binder icons

| Item | Icon |
|---|---|
| Manuscript root | `book` |
| Folder or part | `folder` / `folder-open` |
| Chapter or scene document | `file-text` |
| Research folder | `library` |
| Obsidian vault link | `link-2` with a small vault badge (to be designed) |
| Trash | `trash-2` |
| Image | `image` |
| PDF | `file` |

## Rules

- Every icon-only button has a tooltip and an `aria-label`.
- Don't use icons as decoration next to headings.
- Don't mix filled and outline icons. If a toggle needs an on state, use the accent color instead of a filled variant.
- Custom icons follow Lucide's 24px grid, 2px padding and round joins, exported at 1.5px stroke.
