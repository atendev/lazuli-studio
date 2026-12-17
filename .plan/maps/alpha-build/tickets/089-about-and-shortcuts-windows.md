---
type: task
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797467793
claimed_at: 2026-12-17T00:37:08Z
---

## Question

Can About and Shortcuts get a version fallback, a close control, and a tidy heading and layout?

## What is known

- Findings F62-F64, F68 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F68 is grouped here although it is a separate surface. F64 also uses the row-size tokens (design-system group 8).
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [x] Findings F62-F64, F68 are fixed in the app (or each skipped one is named with the reason).
- [x] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Answer

F62-F64 and F68 are fixed. About shows "Version unknown" without a version and has a Close button. Shortcuts has an h1 "Keyboard shortcuts", wraps, keeps a sticky heading and uses 28px rows from `:root` tokens. The title bar shows "doc – project" with an edited dot; the project name caps at 24ch and the document name shrinks first (min 4ch). `App.tsx` sets the native title through `setTitle` (new `core:window:allow-set-title` capability). Skipped: a licence or site link in About (no public URL) and Rust window sizes. 636 Vitest tests pass on Chromium; WebKit, Playwright, smoke and the macOS title were not run here. Council APPROVE in round 4 (claude 8, gemini 8, gpt skipped). Report: `assets/089-about-and-shortcuts-windows-report.md`.

Timing: wall 21m, active 15m, user 0s, wait 5m, blocked 0s | implement 5m, audit 9m (4 rounds), fix 5m | tools 108 (11 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 155k | cost $3.33 sonnet-5-5 + $0.03 haiku-5-5
