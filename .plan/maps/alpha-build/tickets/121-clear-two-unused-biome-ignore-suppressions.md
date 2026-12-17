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
