---
type: task
blocked_by: []
assets: ["106-fix-the-nodescendingspecificity-warnings-in-styles-css-report.md"]
claimed_by: wfm-alpha-build-master-1797496533
claimed_at: 2026-12-17T09:07Z
---

## Question

Can the two unused `biome-ignore` suppressions in `MenuBar.tsx` (near line 63) and `ProjectWindow.tsx` (near line 365) be removed?

## What is known

- Surfaced by [106](./106-fix-the-nodescendingspecificity-warnings-in-styles-css.md): `biome ci` exits 0 but reports two unused-suppression warnings in these files.

## Done when

- [ ] `biome ci` reports no warning, with no change in behaviour.

Timing: wall 1m, active 1m, user 0s, wait 0s, blocked 0s | implement 34s | tools 8 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 66k | cost $0.29 sonnet-5-5 + $0.01 haiku-5-5

## Answer

Yes. Both suppressions were dead: removed the `useExhaustiveDependencies` ignore above `useEffect(refresh, [project, refresh])` in `MenuBar.tsx` and the `noArrayIndexKey` ignore above the crumb `<span key={at}>` in `ProjectWindow.tsx`. `biome ci` now reports zero warnings; tsc and 760 tests pass. Report: [report](../assets/121-clear-two-unused-biome-ignore-suppressions-report.md).
