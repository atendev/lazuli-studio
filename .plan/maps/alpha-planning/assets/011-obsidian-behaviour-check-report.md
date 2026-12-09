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

Council round 1: see the status line in the ticket report. Minor problems declined: listed there.
