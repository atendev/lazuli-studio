---
type: task
blocked_by: []
claimed_by: wfm-alpha-build-master-1798077159
assets: ["157-update-the-scope-page-on-window-corners-report.md"]
---

## Question

What should the v0.1.0 scope page say about window corners?

## What is known

- Surfaced by [154](./154-square-window-corners-without-a-compositor.md). The Edge row in `docs/v010-scope.md` still says corners are square.
- The design system (`design-system/components.md`, `design-system/foundations/layout.md`) is the current wording: rounded corners, square where no compositor runs.

## Answer

The Edge row in `docs/v010-scope.md` now says the corners are rounded at 12px with an inset hairline, square with the hairline kept where no compositor runs, and both gone when maximised or full screen. Two history sentences in `design-system/foundations/layout.md` now say "Before 074" instead of "v0.1.0". The draft v0.1.0 was cut before 154, so it lacks the square-corner fix. Report: [157 report](../assets/157-update-the-scope-page-on-window-corners-report.md).

Timing: wall 1m, active 1m, user 0s, wait 0s, blocked 0s | audit 38s (2 rounds) | tools 25 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 85k | cost $0.44 sonnet-5-6 + $0.34 opus-5-5
