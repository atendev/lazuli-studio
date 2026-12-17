---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T07:17Z
---

## Question

Can buttons get press, danger-hover and AA-safe disabled states, and the first Start row drop its always-on hover fill?

## What is known

- Findings F07, F10 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F07: no `:active`, no danger hover, and disabled at .45 opacity drops label contrast below AA (not measured; check first). F10: the first recent row always shows the hover fill. Design-system group 3 and 7.
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [ ] Findings F07, F10 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Answer

Yes. Buttons press (`scale(--lz-scale-press)`), the danger button hovers to `--lz-danger-hover`, and disabled buttons use `--lz-bg-disabled` with `--lz-text-disabled` instead of .45 opacity (4.3:1 floor checked in `scripts/contrast.ts` over raised, canvas and sidebar, both themes). The first recent row has no standing fill, shows an inset focus outline, and Enter opens it. `--lz-danger-hover` and `--lz-scale-press` moved from the scoped 078 block into `:root`. Tests in `buttonStates.test.tsx`. Report: [093 report](../assets/093-buttons-and-start-row-states-report.md).

Decisions line: Buttons press, the danger button hovers to `--lz-danger-hover`, disabled buttons use the disabled fill and label (4.3:1 floor), and the first recent row loses its standing fill.

Timing: wall 4m, active 4m, user 0s, wait 0s, blocked 0s | setup 1m, audit 2m (1 round) | tools 33 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 106k | cost $0.96 sonnet-5-5 + $0.01 haiku-5-5
