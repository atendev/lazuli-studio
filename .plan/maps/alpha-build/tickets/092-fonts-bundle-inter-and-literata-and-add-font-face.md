---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797464179
claimed_at: 2026-12-17T00:06:51Z
---

## Question

Can the app ship the faces chosen in 078 and load them with `@font-face`?

## What is known

- Findings F01 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F01 is the biggest finding: `document.fonts` is empty, `fc-list` has neither face, and every writer sees a system fallback. Build to whatever 078 decides (bundle or replace). Mind the AppImage and `.deb` size and the CSP.
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [x] Findings F01 are fixed in the app (or each skipped one is named with the reason).
- [x] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Answer

Inter, Literata (opsz, upright and italic) and JetBrains Mono ship from `@fontsource-variable` (pinned in `apps/desktop/package.json`). `src/fonts.css` imports the faces, `src/fonts.ts` preloads the three Latin uprights from `?url` imports (a static preload in `index.html` is not rewritten by Vite), and the 078 stacks moved into `:root` of `design-system/tokens.css`. The build emits 26 woff2 files (1.1 MB) into `dist/assets`, so both the `.deb` and the AppImage carry them; CSP is `null`. `fonts.test.ts` covers registration, loading, preload and both themes; 613 Vitest tests pass on Chromium. Not verified here: the built app, WebKit, smoke. Council APPROVE in round 2 (claude 8, gemini 8, gpt skipped). Report: `assets/092-fonts-bundle-inter-and-literata-and-add-font-face-report.md`.

Timing: wall 6m, active 5m, user 0s, wait 1m, blocked 0s | implement 1m, audit 4m (1 round) | tools 41 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 109k | cost $1.08 sonnet-5-5 + $0.02 haiku-5-5
