# Dialect check in Obsidian (ticket 012): agent half

Status: agent half done. The user still runs the checks in Obsidian, so the ticket stays open (only the first Done-when box is ticked, no Answer, no Decisions line).

## What was built

- `012-vault/`: a scratch Obsidian vault.
  - Form 1 `1 Emoji highlights.md`, Form 2 `2 Comment.md`, Form 4 `4 Rename test.md` and `Rename me.md` sit at the vault root.
  - Form 3 sits in a Project folder placed three levels deep (`Deep/Inside/Project/`), with two `Chapter 1` Documents, `A/B` and `X/A/B`, a `Scene` that also exists outside, and a `Clash` note. Outside notes are in `Elsewhere/`.
  - `CHECKLIST.md`: plain steps and exactly what to report.
- `012-dialect-check.md`: four empty result slots plus the Obsidian version.

## Decisions

| Question | Options | Choice | By | Verdict |
| --- | --- | --- | --- | --- |
| Where does the Project sit for Form 3? | vault root; deep in the vault | Deep, `Deep/Inside/Project`, and the test file sits inside it, so the open check "Project deep in a vault" is real | implementer, after council round 1 | approved round 2 |
| Which links test partial paths? | only `[[Part 2/Chapter 1]]`; add full path, `A/B` vs `X/A/B`, a name shared with an outside note | the wider set, matching docs/markdown-dialect.md lines 165-167 | implementer, after council | approved |
| Does Form 4 test a name clash? | no; yes | yes, step 5 (Obsidian behaviour only, not the Lazuli rule) | council claude seat | approved |
| Is `docs/markdown-dialect.md` touched? | yes; no | no, no results exist yet (third Done-when box stays open) | implementer | n/a |

## Audit

Council, auto two-seat (claude, gemini; gpt skipped: Copilot credits 17 <= 20).

- Round 1: claude 7 DISAPPROVE, gemini 7 DISAPPROVE. Blocking: the full-path label was wrong, the deep-Project case was not deep, and a link pointed at a missing target. All fixed by rebuilding Form 3.
- Round 2: claude 8 APPROVE, gemini 8 APPROVE.

Minor problems declined: 1 (Form 4 does not test `#heading` on a Markdown link; the vault's Markdown-link line tests path and text only). Fixed: step numbering and the 8-line count, and the Clash note is pre-created.

Skipped gates (auto mode): grilling and user interview (none needed); commit question; CI (no run started).
