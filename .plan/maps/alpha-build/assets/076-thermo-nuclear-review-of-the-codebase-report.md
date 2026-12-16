# Decision report: 076 thermo-nuclear review of the codebase

Mode: auto, child of wayfinder-master. Advice only; only the review file, this report and the ticket changed.

## Decisions

1. **How to split the review.** Options: one reader, or three area readers. Choice: three research subagents (front end, Rust crates, scripts and tests), each with its own `wfs-` tag, 60-call cap and scratch notes. Made by the main thread. The runner names `haiku` for research subagents; I used `sonnet` instead because a strict structural review needs more than a lookup model. They used 19, 29 and 12 tool calls.
2. **What counts as high conviction.** Options: keep every agent finding, or keep only those re-read in code. Choice: the main thread re-read A1, A2, A3 (dead `block` piece, empty branch at `decorations.ts:620`), the `planDecorations` size (it starts at line 239, not 150 as the agent said), `shell.rs` having no test block, and the `lock()` copies. Findings not re-read are marked by the file's own "verified" tags only where checked. Corrected: `planDecorations` is about 375 lines, not 440.
3. **Ranking.** Defects first (A: panic, lock held over reconcile, dead code, debug test hook and silent fallbacks), then structural simplifications (B), front end hygiene (C), tests and scripts (D).
4. **Grouping into tickets.** Related findings share one ticket so a ticket touches one area (see Surfaced list in the report).
5. **Audit.** Auto mode seated Claude (haiku) and Gemini; the GPT seat was skipped because Copilot credits were 18 (the gate is more than 20). Round 1: Claude 8 APPROVE, Gemini 8 APPROVE.

## Declined or fixed minor problems

Fixed: A4 wording (the crash hook is debug-build only); `begin_rewrite` hashes only changed Documents; `dirty()` short-circuits on length (B7 reworded); the undefined "R-snapshot" label; missing line numbers added for A4, B3, B6, B8, B10, C2, D1; line drift in A2 and A3 noted as approximate. Declined: none.

## Unreviewed

`links.rs`, `reconcile.rs` internals, `app_state.rs`, `snapshots.rs`, `native_menu.rs`, `grammar.ts`, `formatting/*`, `linkIndex.ts`, `projectLinks.ts`, most of `styles.css`.
