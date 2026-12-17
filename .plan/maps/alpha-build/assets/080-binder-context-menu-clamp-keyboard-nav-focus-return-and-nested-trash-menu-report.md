# Ticket 080 decision report

Audit: round 1 claude 7 (blocking rebutted), round 2 claude 8 / gemini 7 (blocking fixed), round 3 claude 8 / gemini 9 APPROVE. GPT seat skipped (Copilot credits 18).

| Decision | Options | Choice | By |
|---|---|---|---|
| Menu component | keep inline in Binder / shared `ContextMenu` + pure `contextMenuModel` | shared component, pure fit/step/type-ahead model with unit tests | implementer |
| "+" menu | absolute in scrolling `.tree` / fixed under the button | fixed, `alignEnd` | implementer, F12 |
| Motion | opacity+scale / opacity only | opacity fade via `@starting-style`, no exit (F76 beats F14) | design decision |
| Highlight | CSS hover + focus / one `data-active` | one highlight, pointer and keys share it; global `.menu:not(.app):hover` removed (no other user) | implementer |
| Nested Trash item | hide menu / disabled "Put Back (inside a trashed folder)" | disabled entry | F15 |
| Empty Trash on empty trash | hide / disable | disable | F15 |
| Enter on "+" button with a selected row (gemini r2 blocking) | fix | `onKey` ignores events from `[role=menu], .plus` + test | main thread |
| Menu reopened at same point (claude r2 minor) | fix | per-open `seq` key + test | main thread |
| Hidden focused choice after pointer leave, document scroll (gemini r2 minors) | fix | `rest()` refocuses menu; scroll closer uses `away` + tests | main thread |
| `:active` style (claude r2 minor) | fix | added | main thread |

Declined minors: role=menu inside role=tree (ARIA tree has no menu slot; accepted); no exit fade (design says none); no test for the disabled-hover branch of `rest()` (claude r3, same code path as pointer leave).

Rebutted r1 blocking: "+" menu clipped by `.tree` scroll; no transform/filter/contain in binder css and a test checks `elementFromPoint` hits the item.

Gates run locally: cargo fmt, clippy, test (446), bun test scripts (28), contrast (78 pairs), tsc, biome ci (8 known warnings), vitest chromium 677 pass. WebKit, Playwright and smoke suite not run (not available on this host). Screenshots light and dark checked in round 1 session.
