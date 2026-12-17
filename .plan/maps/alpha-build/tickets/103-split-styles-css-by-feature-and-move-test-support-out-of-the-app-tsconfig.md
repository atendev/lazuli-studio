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

## Answer

Yes. `styles.css` (925 lines) is now an 86-line base (reset, buttons, `.logo`) plus eleven feature files, each imported by its owning component: `projectWindow`, `binder`, `menu`, `menuBar`, `titleBar`, `editorPane`, `status`, `startScreen`, `dialogs`, `about`, `shortcutHelp`. Rules keep their original order; the app-menu variant lost two lines equal to the base. The four test helpers moved to `src/test-support/`, excluded from `tsconfig.app.json` (which `bun run tsc` and `build` now check beside the full config), and Biome's `noRestrictedImports` blocks imports from it outside tests (verified with a temporary violation). Seven Chromium screenshots match HEAD byte for byte; the bundle holds no vitest. Biome warnings fell from 10 to 8. Council round 1: claude 8, gemini 9 (GPT skipped, Copilot credits 18). Not run: WebKit, Playwright e2e, smoke (host). Report: [103 report](../assets/103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig-report.md).

Timing: wall 22m, active 12m, user 7m, wait 2m, blocked 0s | implement 10m, audit 11m (1 round) | tools 65 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 148k | cost $2.11 sonnet-5-5 + $0.02 haiku-5-5
