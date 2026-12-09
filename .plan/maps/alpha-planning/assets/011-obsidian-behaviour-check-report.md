# Decision report: Obsidian behaviour check

Ticket: 011 Obsidian behaviour check (task, HITL). Branch `t3/obsidian-behaviour-check`. Results: `assets/011-obsidian-behaviour.md`.

## Decisions

1. **Who runs Obsidian.** Options: agent drives Obsidian headless (xvfb), or the user runs the GUI steps. Choice: the user, with the agent running the external edits and diffing disk. Made by the main thread, then fixed by the user's rule that no agent opens a window or compositor on their desktop. Obsidian was launched once by accident via `obsidian --version`, stopped, and no process remained.
2. **Where the scratch vault lives.** Options: inside the repo, a temp dir, or `~/Documents`. Choice: `/home/aten/Documents/lazuli-obsidian-scratch`, a new folder, plus a pristine baseline copy beside it. Reason: the user can open it in Obsidian, the repo stays clean, and no real vault was touched. Implementer.
3. **Fixtures.** Chapter 1 carries every frontmatter feature the ticket names (comments, key order, quoting, flow and block lists, odd numbers, unknown nested key, block scalar). A control folder with the same content outside `.lazuli/` separates "dot folders are hidden" from "Obsidian found nothing at all". Implementer.
4. **Evidence split.** Disk results come from `diff` against the baseline and are exact. UI results (explorer, search, switcher, graph, live update, tab follow, link status) come from the user's reports and are labelled so. Where the user did not understand a question (switcher, backlinks) the agent asked again in plain steps.
5. **Scope left unrun.** Optional Check 2 extras (add a tag, add a property, reorder, change a type), the Check 3E typing race, tags/Properties panes for `.lazuli`, and the control `.json` file. Recorded as not run rather than guessed.

## Findings that matter to the format

- `.lazuli/` is invisible to Obsidian and Obsidian never wrote to it. Safe for `.md` and `.json`.
- A Properties edit rewrites the whole frontmatter: comments lost, flow lists to block, quoting and number formatting normalized, key order kept, unknown keys kept. Lazuli must not store anything in frontmatter comments or rely on byte-exact YAML.
- External writes (atomic rename or in place) reach the open editor live with no prompt, and Obsidian re-read before writing, so an external frontmatter change survived a later Obsidian body edit. Renames from outside are followed by the tab but do not update links.

## Audit

Verdict: APPROVE on two seats. The gemini seat (gemini-4-neon on antigravity) never replied: its first run and its retry each ran about 14 minutes with no answer, and both were cancelled. This is a provider outage, not a finding on the work. The master chose to proceed with the claude and gpt seats.

| Attempt | Round | claude (haiku) | gpt | gemini |
|---|---|---|---|---|
| 1 | 1 | APPROVE 8 | APPROVE 10 | no reply, retry also no reply |
| 2 | 1 (confirming, on the fixed text) | APPROVE 8 | APPROVE 10 | skipped, outage |

Minor problems from the claude seat, all fixed, none declined:
- Attempt 1: the "Obsidian reloads before it writes" claim was stated as fact (now softened); Check 1's scope was broader than the evidence (now scoped to the user's report, `.json` marked inferred); the typed text landed on a new line, not as the checklist said (now noted); Check 3A/B results lacked the disk confirmation (added); the race and autosave cases are not run (stated as Not run).
- Attempt 2: the ticket Answer called the control `.json` "indexed normally" and said `.json` is safe without evidence (reworded as inferred); the checklist is in the repo assets file, not outside it (done-when line clarified).

Skipped gates: the Jev audit (run once by the parent), the unslop pass on this report (a hand-off to the master), CI and PR steps (the repo has no remote), and the user commit question (the master said to commit every time).
