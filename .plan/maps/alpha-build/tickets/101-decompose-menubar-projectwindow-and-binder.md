---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797425913
claimed_at: 2026-12-16T13:30:00Z
---

## Question

Can the three god components split so that menu navigation is a pure, unit-testable function and `ProjectWindow` stops duplicating Binder flows?

## What is known

- Findings B5, B6 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- B5: `MenuBar.tsx` (497) holds a ~190-line keyboard state machine in one effect (from about line 214) that re-subscribes six window listeners when `entries` changes. Move: a pure `navReduce(nav, key, ctx)` in `menuModel.ts`, a `useMenuShortcuts` hook, and `entriesOf`, `itemEntry` and `separatorsBefore` into the model. The component drops to about 250 lines.
- B6: `ProjectWindow.tsx` (429) has fourteen state or ref holders, six effects and three ref mirrors; `Binder.tsx:58-404` is one render function. `binderAction` (about 211-221) duplicates `Binder.act`, and `createItem` (223-235) duplicates `Binder.add`. Move: a `BinderGrip` component with `useBinderWidth`, one flush-then-hook-then-run helper, a `StatusBar` component. Saves about 90 lines. `Binder.tsx` also builds the New Document and New Folder menu three times; extract one builder.
- Overlaps with the UI audit tickets for the Binder (080 to 085) and the menu bar (091); do those in either order, no blocking.

## Done when

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.

## Answer

Yes. Menu navigation is a pure `navReduce(nav, key, ctx)` in `menuModel.ts` (with `entriesOf`, `itemEntry`, `separatorsBefore`), driven by a `useMenuShortcuts` hook that subscribes once and reads the latest state through a ref; six new unit tests cover it. `MenuBar.tsx` went from 497 to 222 lines. `ProjectWindow.tsx` went from 429 to 368 and `Binder.tsx` from 404 to 303: `BinderGrip`, `StatusBar`, `BinderRows` (SectionRow, TreeRow, RenameField) are split out, `binderFlow.ts` holds `guarded` and `createAndReveal` so the menu and the Binder share one flush-then-hook-then-run path and `createItem` goes through `api.create`, and `newItemMenu` builds the New Document and New Folder menu once. No `useBinderWidth` hook: `useRestoreState` takes the width and returns `saveState`, so a hook owning the width would be circular; `BinderGrip` takes `onResize` and `onCommit`. Council round 2: claude 9, gemini 9 (GPT skipped, Copilot credits 18). Gates run locally on Chromium: tsc, biome, Vitest 606/606, Playwright mocked 56/56, scripts tests, contrast; not run: cargo gates (no Rust change), WebKit gates, smoke suite. Report: [101 report](../assets/101-decompose-menubar-projectwindow-and-binder-report.md).

Timing: wall 12m, active 11m, user 0s, wait 25s, blocked 0s | implement 6m, audit 2m (2 rounds), gate 1m, handoff 44s | tools 78 (8 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 159k | cost $2.60 sonnet-5-5 + $0.02 haiku-5-5
