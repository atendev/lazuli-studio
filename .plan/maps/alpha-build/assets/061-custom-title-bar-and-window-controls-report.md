# 061 Custom title bar and window controls: decision report

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Where do About and Shortcuts get window permissions? | Deny calls in their capability, or give each window only what it needs | Split the capabilities (`default.json`, `main-window.json`). A Tauri deny is global and had blocked double-click maximise in every window; proved in the built app before and after | Implementer |
| How to stop a drag region maximising About and Shortcuts? | Capability deny, or stop the second mouse-down in the page | Stop it in `TitleBar.tsx` (`controls="close"`) | Implementer |
| Does macOS run the window-state listeners? | Leave them, or return early | Return early in the effect (`7d7e545`) | Council claude (round 1), main thread |
| Native menu bar shows above the new bar, also in About and Shortcuts | Hide it in those two now, or leave it to In-app menu bar | Leave it. The ticket accepts it until that ticket, which removes the native menu. The two must ship together | Main thread |
| Default Project window size stays 1100x800 | Add 38px, or keep | Keep. The ticket grows the fixed sizes and adds a 480x320 minimum; a default is not a fit size. The default page is 38px shorter | Main thread |
| Escape also closes About on macOS | Gate by platform, or keep | Keep. Window setup is unchanged there, and Escape closing a small dialog window is normal | Main thread |

## Verification

- Gates at `7d7e545`: cargo 425, clippy, fmt, tsc, biome (1 `noDescendingSpecificity` warning), Vitest 545, Playwright 50. Release build opens.
- Built-app probe (debug build, temporary script, removed): typed, clicked the bar's Close before the 1 s autosave, app exited with status 0 and the file held exactly the typed text.
- Virtual KWin screenshots of About and Shortcuts, light and dark: no OS title bar, own bar with name and Close, 1px border.

## Blast radius

- Close path: the new button calls `win.close()`, which raises `CloseRequested` and flushes. This is the fact that makes it safe for unsaved text, and the probe above ran it.
- Capabilities: a deny in any capability file applies to every window. Do not add one for a single window.
- Window sizes: the bar is now inside the page area, so a size saved earlier shows 38px less page.
- macOS: decorated as before; the frame returns the page unchanged.

## Not proved here

- `tests/smoke/titlebar.spec.ts` has not run (no `tauri-driver` locally). The master's CI run on the merged batch runs it.
- Drag, edge resize, maximise and close on KDE Wayland and `GDK_BACKEND=x11` need the user's check.

## Audit

- Round 1: claude DISAPPROVE 7; gemini cancelled for a handoff; gpt skipped (Copilot credits).
- Round 2: claude APPROVE 8, gemini APPROVE 8, gpt skipped. Fixed: the CSS lint warning (`6e858ea`), and the macOS effect from round 1. Rebutted: the unrun smoke spec (both seats; the probe used the spec's insert and click method), and gemini's dialog permissions on About and Shortcuts (already granted before this change).
- Declined minor problems: default window size not grown by 38px; Escape closes About on macOS; `:has` support in Focus mode (WebKit has had it since Safari 15.4, and the user's check covers Focus mode).
- Round 3: claude APPROVE 9, gemini APPROVE 9, no problems left. Council verdict: APPROVE.

## After the user's KDE check

- User's answers: steps 2 to 9 all worked on Wayland and X11. Asked for the native menu strip to be hidden on About and Keyboard Shortcuts (user's decision), done in `24c0c8b`. Buttons, corners and shadow unchanged; no change asked.
- Gates at `24c0c8b`: cargo 426, Vitest 545, Playwright 50, tsc, biome, clippy, fmt, release build. Virtual KWin screenshots: no strip or clipping on the two windows, start window keeps its strip.
- Round 4: claude APPROVE 8, gemini APPROVE 9. Both noted a possible one-frame strip flash.
- Round 5: claude APPROVE 8, gemini APPROVE 10. Flash rebutted (cosmetic, 062 deletes the code) and dropped by both. Council verdict: APPROVE.
- Declined: the unit test covers only which window kinds hide the strip; a failed hide only logs.
