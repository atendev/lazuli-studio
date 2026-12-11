# Decision report: 045 built-app md Documents open check

Work: new `apps/desktop/tests/smoke/documents.spec.ts` (3 checks). No edits to `support.ts`, `scripts/smoke.ts` or existing specs.

## Decisions

1. **Where the check lives.** Options: extend `project.spec.ts`/`editor.spec.ts`, or a new spec file. Chose a new `documents.spec.ts` (implementer; the master asked for it so three parallel tickets do not collide). Helpers stay local to the spec, so `support.ts` is untouched and cannot conflict with 043 and 047.
2. **How to relaunch inside one spec.** Options: (a) `browser.reloadSession()` alone, which makes tauri-driver kill the app; (b) SIGTERM the app, wait for it to exit, then `reloadSession()`; (c) read only `state.json`. Chose (b) (implementer). SIGTERM runs the ticket 035 quit flush, which writes the restore state and keeps the open list, and `editor.spec.ts` already proves the SIGTERM exit path on CI. `reloadSession` does not run `beforeSession` (it only runs `onReload` hooks, checked in webdriverio 9.33.1), so `wdio.conf.ts` does not clear `LAZULI_DATA_DIR`. After the exit the spec reads `state.json` (openProjects, projects[path].openItem) before it relaunches.
3. **What "restored" means.** After relaunch the spec waits for the Project window title, both rows with `data-kind="document"`, the first Document `aria-selected="true"` (the other `false`), the editor text equal to what was typed, and the breadcrumb naming the Document with no `.md`. The cursor and scroll are not asserted: the editor exposes no stable read of them through WebDriver, and the ticket asks only for the open Document.
4. **"Title without the extension".** Checked on the row (no row exists titled `<name>.md`, `data-kind="document"`), on the file on disk (`<name>.md`) and on the breadcrumb parts.
5. **Waits.** Every wait is an `until` poll or `waitUntil` on an element, a file's text or process exit. The only timing in the app is the 1 s save debounce, which is polled with a 20 s timeout.
6. **Platform.** The relaunch step skips off Linux, as `editor.spec.ts` does for SIGTERM (it reads `/proc`).

## Evidence

- `tsc --noEmit` and `biome check tests/smoke` pass.
- The in-page selectors (row xpath, `data-kind`, `aria-selected`, `.crumb-part`, editor `textContent`) were proven by a temporary Playwright test on Chromium against the mocked UI with `restore.openItem` set. The test was deleted after it passed.
- Not run here: the spec itself (no WebKit, Xvfb, WebKitWebDriver or tauri-driver on this host).

## Proven where

- Proven in Chromium on the mock UI: the selectors, `.md` Documents reading as `document`, the title without extension, the restored Document opening and being selected.
- Proven only on CI Linux (first run): the built app, the SIGTERM quit flush writing `state.json`, `reloadSession` starting the app again on the same data folder, and the Project reopening with the Document restored. If `reloadSession` does not relaunch reliably under tauri-driver, the spec's `state.json` assertions still hold the saved half (open list and `openItem`); the relaunch half would then fail on CI and need a follow-up.

## Audit

Single-mode council (Gemini weekly quota used up, Copilot credits 18 <= 20). Round 1: claude seat APPROVE, score 8, three minor problems.

- Minor 1, title may not equal the Project name: rebutted. `project.spec.ts:42` already waits for `getTitle() === name` on CI.
- Minor 2, SIGTERM may skip the flush: rebutted. `editor.spec.ts` proves the SIGTERM flush on CI, and the spec's `openItem` assertion catches a miss.
- Minor 3, a second app session in one spec: not a defect. It is the design the master asked for, and it is stated in this report.

Declined: none.
