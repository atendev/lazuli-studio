# 079 Apply the 074 corners, window edge and inputs in the app: decision report

Branch `t3/apply-074-corners-window-edge-inputs`, cut from `t3/apply-074-design-window-inputs` at `f279754`. The user approved the 074 design before this ticket started. The master merges; this branch never merges itself, opens no PR and starts no CI run.

## How to look

Front end on localhost (real IPC is missing in a browser, so the app shows its start window or an error state; the mocked Playwright suite is the way to see the dialog):

```
cd apps/desktop && bun install --frozen-lockfile && bun run dev
# open http://localhost:1420
```

To see the New project dialog with mocked IPC, light and dark: `cd apps/desktop && LAZULI_BROWSER=chromium bunx playwright test app.spec.ts` (it starts the dev server itself).

The real window, as an AppImage, built locally (not run to completion by this ticket; a cold release build is long and needs the system packages below):

```
sudo apt-get install -y --no-install-recommends build-essential pkg-config file patchelf \
  libwebkit2gtk-4.1-dev libgtk-3-dev libsoup-3.0-dev libjavascriptcoregtk-4.1-dev \
  libssl-dev libxdo-dev libayatana-appindicator3-dev librsvg2-dev
cd apps/desktop && bun install --frozen-lockfile && bun run tauri build --bundles appimage
# lands in target/release/bundle/appimage/*.AppImage
```

On this Arch machine the quicker route is the debug binary, which already embeds the built front end: `cd apps/desktop && bun run build && cd ../.. && cargo build -p lazuli-desktop && target/debug/lazuli-desktop` (about one minute warm). Run it on a virtual display or a spare desktop; never on the user's real screen from an agent.

## What changed

- `design-system/tokens.css`: the 074 values are in `:root`, light and dark (the `prefers-color-scheme` block and `[data-theme="dark"]`); the `[data-proposal="074"]` block is gone.
- `apps/desktop/src/styles.css`: one 32px border-box `.inp` with hover, accent border, 3px focus halo (no offset outline), read-only, disabled and error states; `flex: 1` now applies only inside `.fld .row`; dialog buttons are 32px; the secondary button fill moved one step up; the `.err` line has an alert icon; the window frame has 12px corners and an inset hairline `::after` edge that is gone when maximised, full screen or in focus mode; menu radius and padding use tokens.
- `apps/desktop/src-tauri/src/host.rs`: the main, About and Shortcuts windows are transparent when they have no OS decorations, so the 12px corners show.
- Design notes (README, components, color, layout) describe the new rules. `design-system/preview/index.html` stays as a frozen before/after snapshot, and `preview/build.py` says not to rebuild it.
- Tests: Vitest and Playwright now read the frame radius instead of a border, the `.frame` background instead of `body`, and a title bar at y 0.
- Not done on purpose: the F11 title bar centring (ticket 084) and the font files (ticket 092).

## Decisions

1. **Where the frame background lives.** Question: with transparent windows, who paints the page colour? Options: keep `body` painted, or paint `.frame` and make `html`/`body` transparent when a `.frame` exists. Choice: paint `.frame` (implementer, first thread). Why: `body` paint would show square corners.
2. **Window edge as `::after` inset shadow.** Options: a real border, or an overlay that draws the hairline. Choice: `::after` with `box-shadow: var(--lz-window-edge)` above the modal layer (implementer). Why: a border would shift layout (the old 1px offset in `--lz-bar-offset`, now gone) and scrims would cover it.
3. **Transparent only when undecorated.** `.transparent(!chrome.decorations)` on three windows (implementer). Decorated windows keep their OS frame, so nothing changes there.
4. **Secondary button fill.** Raised to `--lz-bg-hover` (hover `--lz-bg-active`) so a secondary button stays distinguishable on the dialog surface (implementer).
5. **Submenu offset.** `.menu.app.sub` offset now follows `--lz-menu-padding` so the submenu aligns with the parent item (implementer). A visible but small change.
6. **Test changes.** Assertions on a 1px border and `body` background were replaced, not loosened (implementer).
7. **KWin shadow (open in the master brief).** Run the debug binary in an isolated virtual KWin (own `dbus-run-session`, own `XDG_*` dirs, socket `wl-agent-079`) on a white backdrop, once on Wayland and once with `GDK_BACKEND=x11`: both show transparent rounded corners, the hairline and no KWin shadow (main thread). Not checked: the user's real KWin with their own settings, and compositors other than KWin.
8. **New project dialog.** Rendered light and dark with the Vite dev server and mocked IPC (main thread): every `.inp` and `.btn` in the dialog is 32px; focus halo and the error state with its icon look right. This is the only dialog with fields in the app.
9. **Deslop.** Reviewed the code diff against `wayfinder/alpha-build-master` (main thread): no restating comments, defensive code or casts to remove.

## Audit

Two rounds, two seats (Copilot credits were under the cap, so the GPT seat was skipped by auto mode).

COUNCIL APPROVE | round 2 | claude 8 | gemini 9 | gpt skipped (auto, Copilot credits 18 <= 20)

Round 1: claude APPROVE 8, gemini DISAPPROVE 7. Gemini's blocking problem was real: hovering Close painted a square danger corner past the 12px window radius. Fixed with a top-right radius on the Close button. Fixed minor problems: the stale "not settled" KWin note, the 4px menu padding line in components.md, read-only fields darkening on hover, the hover transition that snapped back on leave. The round 1 review also exposed that `biome ci` failed on two formatting errors (styles.css, app.spec.ts) that the first thread had reported as passing; both are fixed and `biome ci` now exits 0 with 10 warnings (base had 5, all `noDescendingSpecificity`).

Round 2: claude APPROVE 8, gemini APPROVE 9. Gemini's layout.md line about `--lz-control-md` was fixed.

Declined minor problems:
- `.dialog .btn` is 32px only inside dialogs (claude): the only form buttons are in dialogs.
- Only the New project dialog was measured (claude): it is the only dialog with an `.inp`, one global rule.
- No test asserts the `::after` hairline (gemini): visual, checked in the real-binary screenshots on Wayland and X11.
- Screenshots are not in the diff (claude r2): they are described in decision 7 and 8; the scratchpad files are not committed.
- No test for the Close hover fill (claude r2): visual only.

## Open risks

- Shadow and corner appearance on the user's real desktop (their KWin settings, other compositors, GNOME/Mutter) is unchecked. If a compositor draws a rectangular shadow round the transparent window, the corners will look wrong.
- The shared-radius change touches every menu and dialog; only the start window, New project dialog and the Playwright shells were looked at.
- Playwright ran on Chromium here because WebKit is not installed; the CI gate is WebKit.
