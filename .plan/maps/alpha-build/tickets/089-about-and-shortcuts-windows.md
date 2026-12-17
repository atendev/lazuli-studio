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

- [ ] Findings F62-F64, F68 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Handoff

Branch `t3/about-and-shortcuts-windows`. Work is committed as `wip:`. Audit rounds used: 2 (next is round 3). Tag `wfm-alpha-build-089-1797467793`.

Done: F62 (version fallback "Version unknown", Close button, user-select, overflow), F63 (h1 "Keyboard shortcuts", note moved to Inline group), F64 (wrap, sticky h1, row/kbd tokens moved to `:root`, 28px), F68 (WindowFrame `doc` prop, ProjectWindow `onOpenDoc`, App state, `.tb-pair` spans, document.title). Tests added in App/TitleBar/ProjectWindow tests. Gates passed locally: tsc, biome (8 known warnings), vitest 635, cargo fmt/clippy/test, bun test scripts, contrast. Light and dark screenshots of /about and /shortcuts viewed OK.

Council: claude seat round 2 APPROVE 8 (one minor: edited dot clips at extreme widths, declined). Gemini seat round 2 DISAPPROVE 6:
1. blocking: `document.title` does not set the native macOS title in Tauri. Fix: set the window title in `App.tsx` (`getCurrentWindow().setTitle`, ignore errors outside Tauri) and add `core:window:allow-set-title` to `apps/desktop/src-tauri/capabilities/default.json`; `host.rs:203,233` set titles natively already. Or skip macOS with a stated reason.
2. minor: at 480px `.tb-proj` (24ch, no shrink) squeezes `.tb-doc` and its dot to 0. Fix: give `.tb-proj` `flex: 0 1 auto; min-width: 6ch` and `.tb-doc` `min-width: 8ch`, and keep the dot outside the clipped span.

Left: fix both, run vitest, dispatch round 3 (gemini + claude haiku, brief with ledger), then decision report to `assets/089-about-and-shortcuts-windows-report.md`, Timing close, resolution in the ticket (delete this section), commit, push. Skipped by decision: licence/site link in About (no public URL), Rust window sizes. Files: TitleBar.tsx, titleBar.css, App.tsx, ProjectWindow.tsx.
