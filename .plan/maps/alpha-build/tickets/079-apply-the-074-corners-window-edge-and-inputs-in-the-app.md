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

- [ ] The corners, window edge and input rules are in `:root` and the app, the scoped 074 block is gone, and the fields are 32px in every dialog.
- [ ] Vitest and mocked Playwright tests pass; the user checks light and dark on a virtual display or localhost URL.

## Handoff

Branch `t3/apply-074-design-window-inputs`. Last audit round: 0 (no council run yet). Ticket still claimed. Jev audit and Jev halt: ignore, per the master brief.

Done (committed as `wip:`):
- `design-system/tokens.css`: 074 values moved into `:root`, light and dark (media block and `[data-theme="dark"]`), scoped block deleted.
- `apps/desktop/src/styles.css`: `.inp` 32px anatomy with hover, accent border and 3px halo, read-only, disabled, error; `.inp { flex: 1 }` now only in `.fld .row`; dialog buttons 32px; secondary button fill `--lz-bg-hover`, hover `--lz-bg-active`; `.fld` spacing tokens; `.err` alert icon; menu radius and padding tokens and submenu offset; `.frame` window edge (`::after` inset hairline, 12px radius on titlebar and frame-body, none when maximised, full screen or focus mode); `html:has(.frame)` and body backgrounds transparent.
- `apps/desktop/src-tauri/src/host.rs`: `.transparent(!chrome.decorations)` on the main, About and Shortcuts windows. `cargo check` and `cargo test window_chrome` pass.
- Design notes updated (README, components, color, layout); `preview/build.py` docstring says not to rebuild the frozen preview.
- Tests updated for the frame (radius instead of border; `.frame` background instead of `body`; title bar y 0): Vitest 600 pass and mocked Playwright 56 pass, both with `LAZULI_BROWSER=chromium` (WebKit is not installed here; I downloaded Playwright chromium to `~/.cache/ms-playwright`). `tsc` and biome pass.

Left, in order:
1. Run `deslop` on the diff against `main`... base is `wayfinder/alpha-build-master` if it exists, else the commit before the first 079 commit.
2. `council-audit` against the Done-when list; up to five rounds.
3. Optional: view the New project dialog light and dark (my screenshot spec never opened it; the start window with corners and edge looked right in `/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-036558f0-b68ccb0132736403/b3a91b80-9ce6-441e-b960-4ecc5a71e427/scratchpad/shot-dark.png`).
4. Write the decision report to `.plan/maps/alpha-build/assets/079-apply-the-074-corners-window-edge-and-inputs-in-the-app-report.md` (include: transparent window needs real-desktop check for KWin shadow on Wayland and X11; the frozen preview; the submenu offset change; the test changes). Run the Timing close, record the resolution, delete this section, commit, push, return DONE. Master merges; no PR, no CI.

Files to read first: `apps/desktop/src/styles.css` (search `.frame`, `.inp`), `design-system/tokens.css`, `apps/desktop/src-tauri/src/host.rs`.
