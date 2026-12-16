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

## Handoff

Branch `t3/decompose-menubar-projectwindow-binder`, wip commit `c704e00`. Context hit 155k, so this thread stopped after audit round 1 was dispatched.

Done (all committed):
- B5: `navReduce`, `Entry`, `Nav`, `entriesOf`, `separatorsBefore` in `menuModel.ts`; `useMenuShortcuts.ts` subscribes once (reads latest through a ref); `MenuBar.tsx` 497 to 222 lines; 7 new navReduce tests in `menuModel.test.ts`.
- B6: `BinderGrip.tsx`, `StatusBar.tsx`, `binderFlow.ts` (`guarded`, `createAndReveal`), `BinderRows.tsx` (SectionRow, TreeRow, RenameField), `newItemMenu` in `Binder.tsx` (404 to 303), `ProjectWindow.tsx` 429 to 368. `BinderApi` void methods now return `Promise<unknown>`.
- Decision: no `useBinderWidth` hook. `useRestoreState` takes the width and returns `saveState`, so a hook owning the width would be circular; `BinderGrip` takes `onResize`/`onCommit`.
- Local gates (Chromium): tsc, biome ci (10 old CSS warnings), Vitest 606/606, Playwright mocked 56/56, scripts tests, contrast. Not run: cargo gates (no Rust change), WebKit gates, smoke suite. Deslop done (nothing to remove).

Audit: round 1 dispatched (two seats: claude, gemini; gpt skipped, Copilot credits 18). Claude seat: APPROVE 9, one minor (binderAction is no longer a useCallback; decline: it is only used inside the per-render `actions` object and `createItem`). Gemini seat (gemini-4-neon) still running: read its reply with `task_status` on taskId `node:delegated-task:command%3Amcp%3Aae006f9d-535a-4839-967e-4f2b57421aca%3Adelegate-task%3Adf3cd77f-c1a8-403f-a431-9582db81dbbd`. If it is gone, run round 2 with both seats (round numbering continues at 2). Diff for the seats: `scratchpad/diff1.patch` (may be cleared; regenerate with `git diff main`).

Left, in order:
1. Read the gemini reply; triage; fix or rebut; re-run seats until APPROVE (up to round 5).
2. Step 5: write `assets/101-decompose-menubar-projectwindow-and-binder-report.md`, commit with the work.
3. Run the Timing close, record the resolution in this ticket (delete this section), commit, push without force, return DONE.

Read first: `apps/desktop/src/menuModel.ts`, `useMenuShortcuts.ts`, `binderFlow.ts`, `Binder.tsx`, `BinderRows.tsx`, `ProjectWindow.tsx`.

Update: the gemini seat replied after the handoff: APPROVE 8, three minor problems. Round 1 gate is therefore open on both seats. (1) The diff adds 6 navReduce tests, not 7 (claim wording only). (2) `menuModel.test.ts` test "ignores a disabled or id-less one" asserts only the disabled case; add an enabled entry with an empty id (the "Theme" parent has `id: ""` but is hit by the submenu branch, so use a plain empty-id entry). (3) `createItem` in `ProjectWindow.tsx` repeats the `commands.itemCreate(...).id` wrapper of `api.create`; reuse `api.create`. Fix 2 and 3 (small), then run one confirming round with both seats on the changed hunks, then step 5.
