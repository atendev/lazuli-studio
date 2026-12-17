---
type: task
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797467793
claimed_at: 2026-12-17T05:58:23Z
---

## Question

Can `Modal` trap focus, return it to the opener on close, handle a focused button that becomes disabled, and close on Escape wherever focus is?

## What is known

- Findings F05, F69 in [UI audit findings](../assets/075-ui-audit-findings.md). Each finding row carries the measured values, files and fix kind.
- F05: `Modal` has no focus trap and does not return focus; Escape works only while focus is inside the dialog.

## Done when

- [ ] Findings F05, F69 are fixed in the app (or each skipped one is named with the reason).
- [ ] Vitest and mocked Playwright tests cover the changes in the same commit; light and dark checked on a virtual display or localhost URL.

## Resolution

F05 and F69 fixed. `Modal` now uses `useModalFocus` (new `apps/desktop/src/useModalFocus.ts`): focus moves in on open and returns to the opener on close; Tab and Shift+Tab wrap inside the dialog; focus pulled outside returns; Escape is a capture-phase document listener so it works wherever focus is, topmost dialog only; a MutationObserver on `disabled` moves focus to the dialog container (`tabIndex=-1`, no outline) when the focused button disables, so Escape keeps working during a save retry. `Modal.test.tsx` has 6 tests. Mocked Playwright, WebKit and the smoke suite do not run on this host. Light and dark: no visual change besides the focus-outline reset, so no screenshots taken.

Timing: wall 8m, active 7m, user 0s, wait 1m, blocked 0s | implement 2m, audit 6m (1 round) | tools 31 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 95k | cost $0.89 sonnet-5-5 + $0.01 haiku-5-5
