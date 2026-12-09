---
type: research
blocked_by: []
assets:
  - 003-obsidian-conventions.md
---

## Question

Which Obsidian conventions must a Lazuli project follow to sit inside a vault without breaking it or being broken by it?

## Done when

- [ ] Frontmatter (Properties): supported value types, list and date formats, how Obsidian rewrites frontmatter when a user edits a property.
- [ ] Links: wikilink resolution (shortest path, aliases, headings, block refs), embeds, how Obsidian updates links on rename, and what happens to links into a hidden folder.
- [ ] Files: what Obsidian does with dot-folders like `.lazuli/` (indexed or ignored), attachment folder settings, file name rules across Windows, macOS and Linux.
- [ ] Concurrency: how Obsidian reacts when another program changes an open file, and what Lazuli should expect when Obsidian changes one.
- [ ] Findings saved in `assets/003-obsidian-conventions.md` with sources (official help docs first).

## Answer

Findings: [assets/003-obsidian-conventions.md](../assets/003-obsidian-conventions.md). Facts the format and dialect tickets rely on:

- Frontmatter: keep it flat and use only Obsidian's property types (text, list, number, checkbox, date, date and time, `tags`). One property name has one type across the whole vault. Obsidian has no nested properties and no Markdown inside a property.
- Links: wikilinks by default, with `#Heading` and `#^block-id` targets and `|display text`. Obsidian can rewrite links across the vault when a file is renamed. Links into dot-folders do not resolve, so no Document may live under `.lazuli/`.
- Files: Obsidian appears to ignore dot-folders, but that comes from forum posts, not official docs. A user plugin can expose them, so Lazuli must not depend on either case. Safe file names avoid `\ / : * ? " < > | [ ] # ^`, a leading dot, and a trailing space or period.
- Concurrency: nothing official. Obsidian sometimes auto-merges outside edits to an open file and sometimes misses them. Lazuli has to write atomically, check the file before writing, and treat every watcher event as possibly Obsidian rewriting YAML or links.
- Open: when Obsidian reformats frontmatter, and whether it indexes `.lazuli/`, need a hands-on check. See the Obsidian behaviour check ticket.
