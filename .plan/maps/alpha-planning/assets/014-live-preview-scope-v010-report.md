# 014 Live preview scope: decision report

Ticket: Live preview scope (`.plan/maps/alpha-planning/tickets/014-live-preview-scope-v010.md`). Run in auto mode under wayfinder-master, across two threads (one handoff). Date 2026-12-09.

Audit: council-audit, auto mode (two-seat; Gemini skipped, weekly quota used up). Round 1: claude APPROVE 8, gpt APPROVE 9. Round 2 (confirming after a minor fix): gpt APPROVE 10, claude APPROVE 8. Gate opened at round 2. Gate used: the runner's council audit (the repo defines no ticket loop of its own).

## Decisions

| # | Question | Options | Choice | Made by |
|---|---|---|---|---|
| 1 | Tables in v0.1.0 | render; source block; later | Kept, shown as a source block; rendering later | grilling subagent (sonnet) |
| 2 | Lists | render with markers hidden; source | Render: bullet glyph off the cursor line, numbers as written and never renumbered, hanging indent; toggle bullet/numbered, Enter continues, Tab and Shift-Tab follow the Document's existing indentation | grilling subagent |
| 3 | Task lists | checkbox; list item with `[ ]` text; source | List item with `[ ]`/`[x]` as text, no checkbox | dialect ticket, confirmed by grilling subagent |
| 4 | Images and embeds | render all; render project images only; source | Project images render as a block under the line and keep their place at the cursor; missing and remote images show as source (no network fetch); non-image embeds show as source | grilling subagent |
| 5 | `%%` blocks | Obsidian behaviour (unclosed comments to end of file); closed pairs only | Closed pairs only; unclosed `%%` is plain text (display-only difference from Obsidian); multi-line blocks show whole as a source block | grilling subagent |
| 6 | Forms the dialect did not list | per form | Fenced code renders; indented code, math, tags, HTML, HTML comments and link reference definitions are source; setext headings, escapes, hard breaks, reference links and bare URLs render; missing wikilinks get a missing style | grilling subagent |
| 7 | Partial rule | proposed rule; amendments | Eight rules, with the subagent's amendments: ambiguous parse shows as source, the cursor changes only marker hiding, unedited saves stay byte-identical | main thread proposed, grilling subagent amended |
| 8 | Hint for kept spans | none; tooltip; inline badge | Hover tooltip on kept spans only, not frontmatter | grilling subagent |
| 9 | Kept source style | A plain; B muted; C mono; D hybrid | D: syntax in small muted mono, the writer's words in secondary serif | user, from the mock |
| 10 | Source blocks | A dotted rule; B tinted panel; C none | B: tinted panel, tables and math in mono | user |
| 11 | Default highlight colour | A warning-subtle; B new lemon token; C underline stroke | B: new `--lz-highlight-mark` token in all three token blocks | user |
| 12 | Scene break look | A centred spaced asterisks; others | A | user |
| 13 | Contrast fixes | keep tertiary; raise to secondary/primary | Syntax in a source block uses secondary (tertiary was 4.48:1 on the fill in dark); syntax inside a highlight uses primary (tertiary was 2.89:1 in dark); mock republished | main thread |
| 14 | Glossary and README | skip; add | Added "Kept form" to `CONTEXT.md` and a "Markdown visibility" row to the design-system README | main thread |

## Audit problems

| Problem | Seat | Status |
|---|---|---|
| The Answer's eight-part summary left out rule 4 and counted the tooltip as a rule | claude | fixed |
| Mock lacked the two contrast rules | claude | rebutted: rules are in the mock at lines 132-134 and republished |
| Handoff section still present while Done-when is ticked | claude | rebutted: the resolution commit deletes it |

Minor problems declined:

- claude, round 2: the Answer's short form "The cursor never moves other lines" is ambiguous. Declined: the Answer is a summary, and rule 6 in `docs/markdown-dialect.md` already says the cursor "never changes the layout of another line".

## Files

`docs/markdown-dialect.md`, `design-system/components.md`, `design-system/tokens.css`, `design-system/foundations/color.md`, `design-system/open-questions.md`, `design-system/README.md`, `CONTEXT.md`, `docs/needed-screens.md`, the mock `assets/014-live-preview-mock.html` (https://claude.ai/artifact/9p94WhB157ZbNFu1qawrHU), the grilling record `assets/014-grilling-round1.md`, and the ticket.

## Skipped gates

The commit gate question was skipped on the master's instruction (commit every time). CI steps skipped: no git remote.
