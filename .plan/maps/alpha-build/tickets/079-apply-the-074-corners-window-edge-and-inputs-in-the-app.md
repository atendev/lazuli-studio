---
type: task
blocked_by: ["074"]
assets: ["074-design-round-corners-window-edge-and-inputs-report.md"]
claimed_by: wfm-alpha-build-master-1797395493
claimed_at: 2026-12-16T07:21:19Z
---

## Question

Can the 074 values move from `[data-proposal="074"]` into `:root` and the app, with the window edge, input anatomy and focus halo as proposed?

## What is known

- This starts only after the user approves the 074 preview at `design-system/preview/index.html`. 074 is a proposal until then.
- Proposal: radii 6/8/12 (`--lz-radius-sm/md/lg`) plus `--lz-radius-window` 12px; the 1px `--lz-border-strong` frame becomes 12px corners and an inset hairline `--lz-window-edge` (gone when maximised or full screen); one 32px border-box input anatomy, accent border and 3px focus halo, no offset outline; form buttons 32px. See the [074 report](../assets/074-design-round-corners-window-edge-and-inputs-report.md).
- Move the values into `:root`, delete the scoped block, and remove `.inp { flex: 1 }` (it collapses Name and Template to about 20px inside a column).
- F11 (`.tb-name` `line-height: 37px` tied to the 1px edge) is covered by the Binder layout ticket (084); do not duplicate it here.

## Done when

- [x] The corners, window edge and input rules are in `:root` and the app, the scoped 074 block is gone, and the fields are 32px in every dialog.
- [x] Vitest and mocked Playwright tests pass; the user checks light and dark on a virtual display or localhost URL.

## Answer

Yes. The 074 values are in `:root` (light and dark), the scoped block is gone, and the app uses them: 12px window corners with an inset hairline edge, one 32px `.inp` anatomy with a 3px focus halo, 32px dialog buttons, transparent undecorated windows (`host.rs`). Vitest 600 and mocked Playwright 56 pass on Chromium; `tsc` passes and `biome ci` exits 0 (10 warnings, 5 above base). The New project dialog was rendered light and dark; the real binary in an isolated virtual KWin (Wayland and X11) shows the rounded transparent window with no KWin shadow. Council: round 2, claude 8, gemini 9 (GPT skipped for quota). Not checked: the user's real KWin settings and other compositors. Report: [079 report](../assets/079-apply-the-074-corners-window-edge-and-inputs-in-the-app-report.md).

Timing: wall 13m, active 13m, user 0s, wait 0s, blocked 0s | implement 12m | tools 56 (0 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 143k | cost $2.11 sonnet-5-5
