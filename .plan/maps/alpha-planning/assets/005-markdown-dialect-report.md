# Markdown dialect: decision report

Ticket: Markdown dialect (`.plan/maps/alpha-planning/tickets/005-markdown-dialect.md`). Spec: `docs/markdown-dialect.md`. ADR: `docs/adr/0002-markdown-dialect.md`. Gates: this repo defines no ticket loop, so the wayfinder-runner gates and council-audit applied. The commit gate was pre-answered by wayfinder-master (commit every time, no merge). CI skipped (no remote).

## Decisions made with the user (grilling, four rounds, first thread)

| Question | Options | Choice | Who |
|---|---|---|---|
| Where do features live? | Markdown text; offsets in `.lazuli/` | Markdown text only | user |
| Comment form | `==anchor==%%note%%`; `<mark class>` anchor; point-only; footnote-style | `==anchor==%%note%%` | user |
| Highlight colours | `<mark class="lz-*">` (round 1); Obsidian emoji colours `==🔵text==`; hex | Obsidian emoji colours (round 4 replaced round 1 after research) | user |
| Annotation colour | leading emoji; tag; none | `%%🔵 note%%` | user |
| Underline | `<u>`; `++`; none | `<u>` | user |
| Footnotes | inline `^[…]`; reference `[^1]` | inline written, reference read and kept | user |
| Scene break | `* * *`; `---`; `#` | `* * *` | user |
| Named styles | built-in only; custom styles | built-in only; custom styles map to nearest on import | user |
| Links | `[[Name]]`, shortest unique path when names clash; Markdown links | wikilinks | user |
| v0.1.0 scope | render list vs kept list | emphasis, underline, headings, quote, lists, scene breaks, default highlights, links, images render; rest kept | user |
| Rename updates links in v0.1.0 | yes; no | yes | user |

## Decisions made in this thread (fixing council problems)

| Question | Options | Choice | Who | Raised by |
|---|---|---|---|---|
| Which path does a name-clash link use? | rooted path from the Project folder; shortest unique path ending | shortest unique path ending (matches the user's example `[[Part 2/Chapter 1]]`) | main thread | gemini r1 (blocking) |
| Link resolution order | file name first; exact full path first | exact full path from the Project folder, then file name, then path ending; ties to shortest path, then code-point order, flagged ambiguous | main thread | gpt r2 (blocking), gemini r2 (minor) |
| How v0.1.0 shows kept forms built on rendered ones | all source; render the known part | render the known part, the rest as source: coloured highlight as default highlight with emoji visible; Comment anchor highlighted with `%%note%%` as source; task as list item with `[ ]` visible; callout as block quote; block link opens the Document | main thread | gemini r1 (blocking) |
| Nesting | — | rendered inside kept shows as source; kept inside rendered shows as source within it | main thread | gemini r1 (blocking) |
| `<mark>` with attributes | colour row; default row | default-highlight row | main thread | gemini r1 |
| What rename edits | link text; target only | target only, keeps `#Heading`, `#^id`, `|display`; Markdown links get the new `%20` path; a name clash rewrites links to both Documents | main thread | gemini r1 (minor) |
| Compile of a Comment | drop all; keep anchor words | drop `%%note%%`, `==` and emoji, keep anchor words | main thread | gemini r1 (minor) |
| Block Annotation colour | none; emoji on opening line | `%%🔴` alone on the opening line | main thread | gemini r1 (minor) |
| Note-text encoding | `%\%` only; full reversible encoding | double backslash runs before `%`, `\` between adjacent `%`, one-space padding at `%` ends; reading reverses. Script-checked: every note up to 7 chars over `%`, `\`, space, letter round-trips with no `%%` in the body | main thread | claude r1, r2 (blocking) |
| External image size in research notes | on destination; in alt text | in alt text, `![alt|640x480](url)` | main thread | gemini r1 (minor) |

## Audit

- Round 1 (first thread): claude DISAPPROVE 6, gemini DISAPPROVE 7, gpt APPROVE 8.
- Round 2: claude DISAPPROVE 6, gemini APPROVE 8, gpt DISAPPROVE 7.
- Round 3: claude APPROVE 8, gemini DISAPPROVE 7, gpt APPROVE 9. Both claude and gemini flagged a raw `%%%` in the sample's prose; fixed. Gemini's three minors (padding vs colour prefix, odd backslash runs, a duplicated sentence) fixed.
- Round 4: COUNCIL APPROVE. claude APPROVE 8, gemini APPROVE 9, gpt APPROVE 10.
- Declined minor problems: 0. Rebutted: claude r4 said the missing-link sentence still appears twice; `grep -c` on the spec returns 1 (the seat read both sides of the diff).

## Surfaced

- Dialect check in Obsidian (task, HITL): open `assets/005-dialect-sample.md` in real Obsidian and settle the spec's Open checks. Blocked by the Obsidian behaviour check ticket.
