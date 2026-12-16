# 077 Architecture review of the codebase: decision report

Skill steps 1 and 2 only. No code changed, no interfaces proposed, no grilling.

| Decision | Options | Choice | By |
|---|---|---|---|
| How to explore | one agent, or one per side | two fresh sonnet subagents, front end and Rust, each one sub-question, wfs tags, 60-call cap | main thread |
| Scope vs 076 | repeat or skip | skip every 076 finding; mark overlaps in the card | main thread, per master |
| Candidate count | cut to few, or keep all | keep 11, ranked Strong (2), Worth exploring (6), Speculative (3) | main thread |
| Candidate 1 evidence | trust the subagent or check | checked names.rs:47-52 vs names.ts, binderModel.ts:114-115 vs names.rs:86; searched for a shared names fixture (none: fixtures/ has dialect, links, word-count, obsidian-renamed) | main thread, after claude seat |
| Top recommendation | 1 or 2 | candidate 1 (confirmed drift, no fixture, little 076 overlap); 2 next after 076 B1 | main thread |
| Report format | CDN Tailwind + Mermaid or inline CSS | self-contained inline CSS and hand-built boxes (no network needed); inline thread view is a compact list | main thread |

Audit: see ticket Decisions line. Claude seat round 1: DISAPPROVE 6, two blocking (untested-agreement claim unverified, overlap "none" wrong vs 076 A1); both fixed. Minor: candidate 1 extension-set lines (binderModel.ts:19, 39) now cited here; "ADR" wording dropped from the cards.

Not examined (gaps): binderModel.ts and Binder.tsx internals, ProjectWindow past line 260, decorations.ts and findPanel.ts internals, host.rs, lib.rs, app_state.rs, snapshots.rs, merge.rs, CLI bodies.
