# v0.1.0 feature scope: decision report

Ticket: v0.1.0 feature scope (grilling). Branch `t3/v010-feature-scope`. Scope list: `docs/v010-scope.md`. Gate rules: wayfinder-runner (no repo workflow file). Commit gate skipped as the master instructed (commit every time).

## Decisions

| # | Question | Options | Choice | Made by |
|---|---|---|---|---|
| 1 | Inspector in v0.1.0? | later; synopsis + notes; Properties panel | later (Properties pill covers frontmatter) | user (recommended) |
| 2 | Status bar contents | words + save state; plus chars and selection; no status bar | Document words + save state | user (recommended) |
| 3 | Focus mode | basic; full (typewriter, dimming); later | basic | user (recommended) |
| 4 | Split editor | later; v0.1.0; out | later | user (recommended) |
| 5 | Scrivenings | later; read-only; editable | later | user (recommended) |
| 6 | Corkboard and outline | both later; outline only; both | both later | user (recommended) |
| 7 | Command palette | later; quick open; full | later | user (recommended) |
| 8 | Settings and theme | no window + View menu theme and zoom; small settings window; follow OS only | no window, View menu override, zoom | user (recommended) |
| 9 | Find and replace | in-Document; find only; project-wide | in-Document find and replace | user (recommended) |
| 10 | Window frame | native title bar + menu bar; custom title bar; no menu | native title bar + menu bar | user (recommended) |
| 11 | Word count rules | prose only, footnotes count; no footnotes; raw words | prose only, footnotes count | user (recommended) |
| 12 | Projects and windows | one window, reopen last; many windows, reopen last; one window, start screen | many windows, reopen last | user (not the recommendation) |
| 13 | Restore on reopen | Document, cursor, scroll, folds, window, binder width; Document only; nothing | full restore | user (recommended) |
| 14 | Binder panel | resize + hide; resize only; fixed | resize + hide | user (recommended) |
| 15 | Multi-window behaviour | new window and focus duplicates, last close quits; replace if empty; last window shows start | new window, focus duplicates, last close quits, reopen all | user (recommended) |
| 16 | Focus mode extras | Esc hint + Document words; text only; as designed with session words | Esc hint + Document words | user (recommended) |
| 17 | Binder word counts | later; v0.1.0 | later | user (recommended) |
| 18 | Editor header | breadcrumb only; nothing; breadcrumb + disabled tabs | breadcrumb only | user (recommended) |
| 19 | Vault parts of the designs (linked vault notes, vault sync state, vault notes in the palette, vault link rows) | later; out | out, as the map already rules Obsidian integrations out of scope | main thread |
| 20 | Toolbar and Compile button | later; out | later, with compile | main thread |
| 21 | Focus mode hides the title bar, menu bar and breadcrumb too | yes; no | yes, matching "everything but the text" | main thread, after a gemini finding |
| 22 | "File changed outside Lazuli" dialog | v0.1.0; v0.1.0?; later | v0.1.0; the core architecture ticket picks its choices | main thread, after the claude seat blocked on `v0.1.0?` |
| 23 | "Close with unsaved changes prompt" | v0.1.0; v0.1.0?; later | later; moves to v0.1.0 if the core architecture ticket picks explicit saves | main thread, same finding |

The user confirmed the full summary before the write-up.

## Audit

Council in auto mode, full seats (claude on haiku, gemini-4-neon, gpt-6.1-sol). APPROVE in round 5: claude 8, gemini 10, gpt 10.

- Round 1: claude APPROVE 8, gemini APPROVE 8, gpt DISAPPROVE 7. Fixed: the full app window row listed vault sync as later (gpt blocking, gemini minor). Fixed: focus mode did not say it hides the breadcrumb and menu bar (gemini). Fixed: the close prompt row contradicted the scope page (gemini). Rebutted: the editor empty states row already existed (claude). Rebutted: the decision report is written after approval (claude).
- Round 2: gpt 9 and gemini 10 APPROVE; claude DISAPPROVE 6 on the `v0.1.0?` close prompt row.
- Round 3: claude held it, DISAPPROVE 6, rebuttal not accepted.
- Round 4: a note that the two rows stay open on purpose. gpt 10, gemini 10; claude held it, DISAPPROVE 6.
- Round 5: both rows marked (decisions 22 and 23). All three APPROVE.

Declined minor problem: the claude seat noted that the close prompt is set to later on an auto-save premise the core architecture ticket has not confirmed. Declined because the row and the Answer already say that ticket moves it to v0.1.0 if it picks explicit saves.

## Left to other tickets

- Core architecture: save state values, save menu items, the close prompt if saves are explicit, the choices in the file changed outside dialog, and whether the core or the UI counts words.
- Project format: where restore state is stored (per-Project state plus the app-level list of open Projects).
