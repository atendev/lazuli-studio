# Obsidian conventions for coexisting with a Lazuli project

Researched 2026-12-09. Tags: [official] = Obsidian help site; [forum-user] = forum post by a non-staff user; [plugin/3rd] = unofficial. Help pages moved from help.obsidian.md to obsidian.md/help (301); links below use the new host.

## 1. Frontmatter (Properties)

- Types: Text, List, Number, Checkbox, Date, Date & time, Tags (Tags only for the `tags` property). A property name has one type vault-wide. [official] https://obsidian.md/help/properties
- Formats: Date `YYYY-MM-DD`; Date & time `YYYY-MM-DDTHH:MM:SS` (no timezone shown); Checkbox `true`/`false` (empty = indeterminate, often treated false); Number is a literal, ints and decimals; List is hyphen items (text, numbers or links). [official] https://obsidian.md/help/properties
- Text is single line, no Markdown rendering. Internal links must be quoted (`link: "[[Episode IV]]"`). [official] same page
- Names must be unique per note; order does not matter. [official] same page
- Nested properties are NOT supported in the Properties UI (use source mode). Markdown in properties is intentionally unsupported. [official] same page
- A JSON block in frontmatter is read and saved back as YAML. Obsidian auto-adds quotes around internal links typed into properties. [official] same page
- Rewriting: the page gives no general rule on reformatting when a property is edited (see Gaps). Implication: Lazuli should keep frontmatter flat, use only the types above, and expect Obsidian to rewrite only on user property edits.

## 2. Links

- Default is wikilinks `[[Note]]`; a setting (Files and Links > Use [[Wikilinks]]) switches to Markdown links `[Note](Note%20name)`. Markdown links need spaces URL-encoded as `%20`; wikilinks do not. [official] https://obsidian.md/help/links
- Headings: `[[Note#Heading]]`, nested `[[Note#H1#H2]]`. Block refs: `[[Note#^id]]`; id is appended to a paragraph as ` ^id`, or on its own line between blank lines for quotes/lists/callouts/tables; custom ids use letters, digits, dashes only. Block refs "won't work outside of Obsidian". [official] same page
- Aliases: alternate note names usable vault-wide; display text `[[Note|Text]]` applies to one link only. [official] same page. (Alias storage is the `aliases` property; see Gaps.)
- Avoid `# | ^ : %% [[ ]]` in link targets. Folder paths in links start at the vault root with forward slashes. [official] same page
- A link to a nonexistent note creates it at that folder path rather than the default new-note location. [official] https://obsidian.md/help/Linking+notes+and+files/Internal+links
- Rename: Obsidian "can automatically update internal links" on rename; setting Files and links > Automatically update internal links, off = prompt. [official] same page
- New link format (Shortest path / Relative / Absolute): not in the current help pages fetched. [3rd mirror] DeepWiki lists the three options; default shortest path uses the bare name unless duplicates exist. https://deepwiki.com/victor-software-house/obsidian-help/3.1-internal-links-and-backlinks. [forum-user] Bug report: with wikilinks off and shortest path, rename can strip the path from links. https://forum.obsidian.md/t/renaming-file-removes-path-from-links-to-it-when-new-link-format-is-shortest/106794
- Embeds: `![[Note]]`, `![[Note#Heading]]`, `![[Note#^id]]`; images `![[img.png|640x480]]` or `|100`; PDFs `![[doc.pdf#page=3&height=400]]`; audio `![[a.ogg]]`; canvas shows shapes only. [official] https://obsidian.md/help/embeds
- Links into a hidden folder: not documented. See Section 3; the only evidence is a forum bug about links to dot-prefixed files breaking (https://forum.obsidian.md/t/links-to-files-starting-with-dot-break/43105/6, repro-tagged, reply by user WhiteNoise, staff status unconfirmed). Assume such links will not resolve.

## 3. Files

- Dot-folders: the help site documents `.obsidian` as the default config folder and that a renamed config folder must start with a period. [official] https://obsidian.md/help/Files+and+folders/Configuration+folder
- Not stated in official help whether dot-folders are indexed. Evidence that Obsidian treats them as non-existent (not shown in explorer, search or graph): [forum-user] "treat all dot files as non-existent" (vjprema) https://forum.obsidian.md/t/enable-use-access-to-hidden-files-and-folders-starting-with-a-dot-dotfiles-dotfolders-within-obsidian/26908 ; reply "We do not support/ignore complitely hidden files" by WhiteNoise (role unconfirmed) https://forum.obsidian.md/t/links-to-files-starting-with-dot-break/43105/6 . [plugin/3rd] Plugin pages (e.g. https://community.obsidian.md/plugins/hidden-folders-access) say dot paths are filtered at the vault-adapter level and Obsidian Sync never syncs paths starting with `.`. A long-open feature request exists, so a user plugin may expose `.lazuli/`; Lazuli must not rely on either state.
- Filenames cannot start with a dot in Obsidian's UI. [forum-user] churnish, v1.8.10 tooltips: all OSes block `[]#^|`; macOS/iOS/Linux also `\ / :`; Windows `* " \ / < > : | ?`; Android `\ / : * ? < > "`. https://forum.obsidian.md/t/list-of-all-forbidden-filename-characters/103977 . Files made on Linux with `< > |` can be inaccessible on Windows: https://forum.obsidian.md/t/adding-characters-to-note-names-on-linux-ios-makes-them-inaccessible-on-windows/120767 . Safe rule for Lazuli: avoid `\ / : * ? " < > | [ ] # ^`, leading dot, trailing space/period.
- Native file types: `.md`, `.base`, `.canvas`; images avif/bmp/gif/jpeg/jpg/png/svg/webp; audio flac/m4a/mp3/ogg/wav/webm/3gp; video mkv/mov/mp4/ogv/webm; `.pdf`. [official] https://obsidian.md/help/file-formats . Other files are not shown by default (confirm in app; the "Detect all file types" setting is not covered by fetched help).
- Attachment location setting ("Default location for new attachments"): Vault folder; In the folder specified below; Same folder as current file; In subfolder under current folder (created on demand). [official] https://obsidian.md/help/attachments

## 4. Concurrency

- Official help pages fetched say nothing on external modification (faq, file-recovery pages returned not-found).
- [forum-user] Obsidian detects external edits to an open file and shows "has been modified externally, merging changes automatically"; users report it can merge cleanly or overwrite, and one reports a prompt with Keep Obsidian's / Merge / Keep External / Keep Both. Reports of a roughly 2 s window before Obsidian's save. https://forum.obsidian.md/t/editor-add-a-toggle-to-disable-automatic-merging-of-changes-non-obsidian-sync/14874/15 , https://forum.obsidian.md/t/has-been-modified-externally-merging-changes-automatically/111594
- [forum-user] Conflicting reports: some say an open file does not refresh until reopened (https://forum.obsidian.md/t/obsidian-doesnt-reload-the-current-file-when-it-is-changed-outside-of-obsidian/114185), and network drives may not surface changes (https://forum.obsidian.md/t/file-changes-on-a-network-drive-made-outside-obsidian-are-not-shown/22710).
- Implications for Lazuli (inference, not sourced): write atomically (temp + rename), re-read before write and compare mtime/hash, write whole files rarely and on idle, treat any file watcher event as possibly Obsidian's own rewrite (it may reformat YAML or update links in many files after a rename), and never keep Lazuli-only state in the Markdown files that Obsidian may rewrite.

## Gaps

- No official statement on whether Obsidian indexes dot-folders; evidence is forum/plugin only. Test empirically with a `.lazuli/` folder containing `.md` files.
- No official rule for when Obsidian reformats frontmatter (key order, quoting, list style, comments, unknown YAML). Test empirically by editing a property on a file with comments and unusual YAML.
- Link-format setting (shortest/relative/absolute) is not in the fetched official pages; sources are a 3rd-party mirror and forum.
- Aliases: `aliases` property behaviour not read from the official aliases page. Not fetched.
- External-change behaviour has no official or staff source; mechanism (diff/merge) unverified.
- Filename rules come from a user-compiled list for v1.8.10; may have changed. Case-sensitivity of link resolution and Unicode normalisation not covered.
- Rename link updates: whether Obsidian rewrites links in files inside the vault but outside its index (e.g. under `.lazuli/`) is not documented.
- Not researched: tags syntax, templates, Obsidian Sync/ Git conflict behaviour, Windows long paths.
