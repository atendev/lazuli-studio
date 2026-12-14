---
type: task
blocked_by: ["060"]
assets: []
claimed_by: wfm-alpha-build-master-1797217461
claimed_at: 2026-12-14T03:53:58Z
---

## Question

Turn off OS decorations and build the title bar and window controls that [Custom window chrome design](060-custom-window-chrome-design.md) picked: option A, one 38px row, in every window it lists.

## Build from

- Behaviour: "Title bar and window controls" in `docs/v010-scope.md`. Look: "Title bar" in `design-system/components.md`. Boards: option A and the shared boards in `../assets/060-screens-mock.html`. Reasons: `docs/adr/0004-own-window-chrome.md`.
- Test results and source notes: `../assets/060-window-chrome-notes.md`.

## Scope

- Project, start, About and Keyboard Shortcuts windows, on Linux and Windows. Leave macOS decorated.
- The bar, the name, the three controls, the border, the unfocused and dialog-open states, and Escape in About.
- Focus mode hides the whole bar and the border, and both come back on leaving.
- The menus are [In-app menu bar](062-in-app-menu-bar.md). Leave their place on the left empty. Until that ticket lands the native menu bar sits above the new bar, so the two must ship in the same release.

## What is known

- `data-tauri-drag-region` gives drag, double-click and snapping on both backends. Tauri's script skips buttons. The name needs the attribute too.
- Permissions needed: start-dragging, internal-toggle-maximize, minimize, toggle-maximize, close. About and Keyboard Shortcuts need only start-dragging and close. Drag must not maximise those two.
- On Linux a 5px resize strip from Tauri lies over the page and takes the press, so the top 5px of the bar resizes the window. It is off when maximised or not resizable.
- Fixed sizes in `host.rs` grow by 38px: About from 360x330 to 360x368, Keyboard Shortcuts from 420x540 to 420x578, and its minimum from 360x320 to 360x358. Project and start windows get a 480x320 minimum. A saved size is still the page size, so it needs no migration.
- A dialog's scrim must start below the bar, so the window can still be moved and closed.

- Windows are built in `apps/desktop/src-tauri/src/host.rs` (`create_window`, About, shortcuts).
- The webview needs window permissions in `src-tauri/capabilities/` for drag, minimise, maximise and close. Today only the shortcuts window may close itself.
- The close button must go through the same flush path as File > Close Window, so unsaved text is written first.
- Window size restore (tickets 026, 042, 050) must still work without decorations.

Skills: `blast-radius`, `tdd` for shell logic.

## Done when

- [ ] No window shows the OS title bar, and each matches the picked design in light and dark.
- [ ] Drag, edge resize, maximise and close work on KDE Wayland and with `GDK_BACKEND=x11`, checked by the user.
- [ ] A long Project name is cut with an ellipsis at 480px wide, and the menus' place, the controls and the name's drag area still fit.
- [ ] Escape and the close button close About and Keyboard Shortcuts.
- [ ] Focus mode shows no bar and no border, and both return on Esc.
- [ ] On macOS the window setup is unchanged.
- [ ] Closing with a dirty Document saves it, proved by a built-app spec.
- [ ] Window size still restores, and CI passes.

## Handoff

Branch `t3/custom-title-bar-window-controls-1` (local, not pushed), code at `e7e7d8b`. No council round yet (last round: 0). Stopped by the 5-hour usage limit notice, not by context.

**Done:** the bar and wiring (`89e2d70`). `TitleBar.test.tsx` (11 pass), `tests/e2e/titleBar.spec.ts` (4 pass), smoke spec `tests/smoke/titlebar.spec.ts` (written, not run: no tauri-driver here, CI only). Full Vitest 543/544 in Chromium; the one failure is the `wordCount.test.ts` frame budget, which passes alone. Playwright 46 pass before the new spec. `cargo test`, clippy, fmt, tsc, build and biome pass. No other smoke spec depends on sizes or a Close button.

**Screenshots (virtual desktop, X11):** light and dark project window match option A, no OS title bar, unfocused dims, long name cut at 480x320. About, Shortcuts and the start window were not screenshotted: synthetic input does not reach that desktop (XTEST is not delivered), so drag, resize, maximise and close are untested by hand.

**Left, in order:**
1. Update `docs/needed-screens.md` rows owned by 061, and `docs/core-architecture.md` if it describes windows.
2. blast-radius, council audit, report, push, PR to `wayfinder/alpha-build-master`.
3. QUESTIONS for the user's KDE check. Build: `bunx tauri build --debug --no-bundle` in `apps/desktop`, output `target/debug/lazuli-desktop`. Run with a throwaway `LAZULI_DATA_DIR`.

**Read first:** this ticket, `apps/desktop/src/TitleBar.tsx`, "Title bar" in `design-system/components.md`.
