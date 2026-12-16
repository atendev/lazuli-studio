# 078 decision report

Ticket: Design-system proposals from the UI audit and the font decision. Type: design. Auto mode, child of wayfinder-master. Gates used: the runner's own (repo files define none). Skipped gates: user commit question (master's standing instruction), CI (master runs it on the batch), user preview approval (user not reachable).

**The user has NOT yet approved the preview.** Preview: `assets/078-preview.html` (render: `assets/078-preview.png`).

## Decisions

| # | Question | Options | Choice | Made by |
|---|---|---|---|---|
| 1 | Fonts (F01): bundle or replace? | bundle Inter + Literata; replace with system faces; replace with smaller faces | Bundle Inter (wght, upright, 219 KB), Literata (opsz, upright + italic, 746 KB), JetBrains Mono (wght, upright, 86 KB) from `@fontsource-variable`. 1.05 MB total, 199 KB Latin at first paint, Latin uprights preloaded. Replacing saves at most 1 MB and loses Literata's optical sizes and italics. | main thread (earlier session) |
| 2 | Fallback stacks | — | UI `Inter Variable, Inter, system-ui, …, sans-serif`; manuscript `Literata Variable, Literata, Source Serif 4, Noto Serif, Georgia, serif`; mono `JetBrains Mono Variable, …, monospace` | main thread |
| 3 | Row height (F03, F36) | 26px token; 28px shipped | 28px everywhere (`--lz-row-height`) | main thread |
| 4 | How to scope before approval | edit `:root`; scoped block | `[data-proposal="078"]` block in tokens.css, rules in components.md "Proposal 078", same pattern as 074 | main thread |
| 5 | Dialog button stacking threshold | 400px container; 240px content box | 240px content box (window under ~320px). 400px stacked every narrow dialog. | gemini seat, round 1 |
| 6 | Menu bar label focus form | outward ring; inset ring | inset, with rows and bars | gemini seat, round 1 |
| 7 | Disabled text contrast | darken token; keep and cite WCAG 1.4.3 | keep the colour so disabled stays quieter than tertiary; claim corrected to lowest 4.07:1 light, 4.41:1 dark | main thread after gemini round 1 |
| 8 | Contrast evidence | inline numbers; computed table | `assets/078-contrast.md`, all pairs composited over each surface. Dark scrollbar claim corrected to 3.04:1 on raised. | claude + gemini seats, round 1 |
| 9 | Preview defects found on render | — | fixed: Find showed two focused controls; drop line and folder drop shown at once (now split); short dialog clipped its buttons (scrim grid fix) | main thread |

## Audit

Council (two seats; gpt skipped, Copilot credits 18 ≤ 20). Round 1: claude 7 DISAPPROVE, gemini 7 DISAPPROVE. Round 2: claude 8, gemini 8 APPROVE with minor fixes. Round 3 (confirming): **APPROVE, claude 9, gemini 9.** Rebutted: preview never rendered (rendered, PNG saved); OS-dark path stripped in preview (both dark blocks hold identical values); font-display swap vs block (packages use swap; preview uses block for stable renders).

Declined minor (1): the render does not exercise the OS-dark media path. Same values as the explicit dark block; the app tickets test both paths.
