# 075 decision report: UI audit with the UI skills

Result: 86 findings (F01-F86) in `assets/075-ui-audit-findings.md`, 10 design-system proposal groups, 16 surfaced app tickets. No file under `apps/` or `design-system/` changed.

## Decisions

| Question | Options | Choice | Who |
|---|---|---|---|
| How to cover the surfaces the first thread skipped | read everything in the main thread; split across research subagents | four sonnet subagents, one sub-question each (Binder; menu bar, Find, focus mode; dialogs, About, Shortcuts, empty states; motion and interrupt, static) | main thread |
| Browser or video for the interrupt and animation passes | record video in a virtual KWin; read the CSS | read only. The app has three CSS transitions and no keyframes, so none can jump or restart. No video recorded | main thread |
| Screenshots in `assets/075-shots/` | copy 4-6 screenshots | skipped. The findings carry measured values from the preview instead | main thread |
| Contradicting findings between passes (context menu scale, Binder row motion, focus-mode fade, row height) | keep both; pick one | picked one each, listed under "Reconciled decisions" in the findings file | main thread, after council round 1 |
| Typewriter scroll and dimming missing in focus mode | log as bug; skip | skipped, `docs/v010-scope.md` lists them as later | focus subagent |
| Task list and table rendering as raw text (F09) | bug; scope | scope, per `docs/markdown-dialect.md` lines 55 and 85 | main thread |
| Findings unconfirmed live (F16, F28, F37, F39, F43, F48) | drop; keep with a flag | kept, flagged in the file's coverage notes | main thread |

## Audit

Council auto mode, two seats (claude haiku, gemini-4-neon). GPT seat skipped: Copilot credits 18 <= 20.
- Round 1: claude 6, gemini 6, both DISAPPROVE. Blocking: surfaced tickets missing, DS list dropped "both" items, false claims in F17, F33, F44, F54, unreconciled contradictions. All fixed or rebutted by edit (the four claims were checked against `styles.css` and were wrong).
- Round 2: claude 8 APPROVE, gemini 8 APPROVE.
- Declined minor problems (6): decision-record rows carry "none" as fix kind; F07 contrast not measured; F68 grouped with About and Shortcuts; F33 armed fill may clash with the expanded fill; F29 tagged both although its DS part was reconciled away; F15/F27/F60/F67 overlap in the empty-Trash case.

## Biggest finding

`Inter` and `Literata` are named in `design-system/tokens.css:38-39` but no font file ships and neither is installed (F01). Writers see a system fallback for the manuscript and the UI. This leads the design-system proposals.
