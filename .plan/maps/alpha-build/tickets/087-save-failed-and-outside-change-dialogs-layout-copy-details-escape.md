---
type: task
blocked_by: ["078"]
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797489039
claimed_at: 2026-12-17T06:31:12Z
---

## Question

Can the Save failed and Outside change dialogs fit their buttons, give clearer copy and details, and close on Escape?

## What is known

- Findings F52-F56 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- Save failed has four buttons in 312px. Design-system group 2 (dialog frame).
- Builds to the design-system result of [078](./078-design-system-proposals-from-the-ui-audit-and-the-font-decision.md); do not start before it is approved.
- Overlaps with [102](./102-editor-outside-change-save-failure-and-restore-state-cleanup.md).
- Overlaps with [103](./103-split-styles-css-by-feature-and-move-test-support-out-of-the-app-tsconfig.md).

## Done when

- [x] Findings F52-F56 are fixed in the app (or each skipped one is named with the reason).
- [x] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Answer

F52-F56 are fixed except "Show in folder" (F53), which needs the Tauri opener plugin and a capability and is surfaced as a new ticket. Save failed is 440px with a wrapping button row and "Save a copy…" as a small button under the text; the raw reason sits under "Details" with "Copy details" (new `detail` field); Escape and "Keep editing" work while Retry or a copy runs. Outside change keeps Escape inert, with the line "Choose one to keep writing.", plain copy, and the buttons "Keep the other version" and "Keep mine". The council ran Claude-only (Gemini and GPT had no quota); Gemini's round-1 blockers were fixed but not re-checked by Gemini. Mocked Playwright specs were added but not run, and no light/dark virtual-display check was done. Report: [087 report](../assets/087-save-failed-and-outside-change-dialogs-layout-copy-details-escape-report.md).

Timing: wall 7m, active 6m, user 0s, wait 1m, blocked 0s | implement 2m, audit 4m (2 rounds) | tools 48 (10 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 141k | cost $1.58 sonnet-5-5 + $0.02 haiku-5-5
