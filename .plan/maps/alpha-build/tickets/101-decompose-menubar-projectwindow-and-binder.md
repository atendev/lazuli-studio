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
