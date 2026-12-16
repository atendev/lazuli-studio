---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797464179
claimed_at: 2026-12-16T23:36:50Z
---

## Question

Can `styles.css` split into per-feature files imported by their components, and the test helpers move to a folder the app tsconfig excludes?

## What is known

- Findings C1, C2 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- C1: `styles.css` (852 lines) is one global sheet. Menu styles are a base `.menu` overridden by `.menu.app` and `.menu.app.sub` (about 759-770), and `.menu.ctx` resets position again. Split by feature (binder, menu, dialogs, status), import from the owning component, and make the app-menu variant set only what differs. About 40 lines. Run a visual diff; only the menu rules were compared.
- C2: `fakeBindings.ts` (219, imports `vitest`), `livePreview/testing.ts`, `formatting/testing.ts` and `wordCountTesting.ts` compile under the app tsconfig. Move them to `src/test-support/`, excluded from the app tsconfig, plus a lint rule against imports from it outside tests. The bundle is probably clean (inferred from imports, not measured).
- Many UI audit tickets edit `styles.css`; this ticket overlaps with 084, 085, 087 to 089, 091 to 094. Land whichever comes first and rebase the other.

## Done when

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.
