---
type: task
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797464179
claimed_at: 2026-12-17T00:06:51Z
---

## Question

Can rename behave the same on Escape and on blur, show its hint without moving rows, and stay open when the rename fails?

## What is known

- Findings F16-F19 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F16 is unconfirmed live (see the coverage notes in the findings file). F17 touches the doubled focus outline on the rename input.
- Overlaps with [101](./101-decompose-menubar-projectwindow-and-binder.md).

## Done when

- [ ] Findings F16-F19 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

Timing: wall 13m, active 13m, user 0s, wait 0s, blocked 0s | implement 2m, audit 10m (1 round) | tools 49 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 120k | cost $1.40 sonnet-5-5 + $0.01 haiku-5-5

## Resolution

F16-F19 fixed in `BinderRows.tsx`, `binder.css`, `binderModel.ts`. Escape sets a `cancelled` ref so a blur never commits; blur with an invalid, empty or clashing name keeps the field open, focused, with its text and hint; the field has `maxLength` 200 (no core limit found to tie it to). The hint is an absolute popover under the field, so rows never move. The rename input loses the doubled ring and matches the label's box. Vitest (4 new) and one mocked Playwright test; light and dark checked on Chromium. Not run here: WebKit, Playwright, smoke. F16 still needs a look on the Tauri webview. Report: `assets/081-binder-rename-escape-vs-blur-no-layout-jump-keep-field-open-on-error-report.md`.
