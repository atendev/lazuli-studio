# Decision report: 044 built-app live preview forms check

Work: new `apps/desktop/tests/smoke/forms.spec.ts` (5 checks), page helpers in `apps/desktop/tests/smoke/formsPage.ts`, and a Playwright proof in `apps/desktop/tests/e2e/formsPage.spec.ts` (3 tests). No edits to `support.ts`, `scripts/smoke.ts` or existing specs. No app defect found, so no `fix:` commit.

## Decisions

1. **Where the check lives.** Options: extend an existing spec, or a new spec file. Chose a new `forms.spec.ts` (implementer; the master runs several smoke tickets in parallel and a new file avoids collisions).
2. **How the Projects get their files.** Options: drive the app to create Documents and paste images (images cannot be pasted in v0.1.0), or write the Projects on disk first. Chose to write them on disk with a hand-made `.lazuli/` (marker, empty Binder, three sections) and let the core index the plain files on open (implementer; checked once with `target/debug/lazuli tree` that it indexes them).
3. **How the first Project opens.** Options: the native folder picker (cannot be answered), or `invoke project_open` with the path plus the shell's own `project-attached` event. Chose the second. The start window takes the Project, and the spec asserts the reply is `opened` and waits for the window title to match the Project name.
4. **How an image is shown to be loaded.** Options: the block exists, `img.complete`, or `complete && naturalWidth > 0`. Chose the last, with a valid 1x1 PNG (CRCs included), because `complete` is also true for a failed image. A failed load makes the editor drop the `img` and mark the block `lp-image-broken`, so a block with no `img` counts as broken. The spec also asserts the address starts with the asset scheme (`asset://localhost/` or `http(s)://asset.localhost/`) and holds the Project's folder name.
5. **What "../ path" covers.** `Manuscript/Opening.md` holds `![up](../Research/Pictures/up.png)` next to a plain `Research/Pictures/plain.png` image. Both must load; the check matches on the encoded file name (`%2Fup.png`).
6. **How a link click is made.** Options: dispatch a click through the page, or WebDriver click on the link mark. Chose the WebDriver click on the `.lp-wiki` mark found by its shown text, which is what a writer does. The marks' text excludes the brackets, so the selector holds with the cursor on the line.
7. **What the link checks assert.** A found link: the Document's row becomes `aria-selected="true"`, the old row `false`, and the editor text equals the Document's text. A missing link: the status bar shows `No Document named Nowhere Ever` (polled, since the note stays four seconds), the old row stays selected and the editor still shows the old text. The marks' `lp-missing` class is asserted first.
8. **The Project with spaces.** A second Project would open in a window the driver may not see. So the spec ends the session and relaunches on it, the same pattern as `documents.spec.ts` (SIGTERM, wait for exit, rewrite `openProjects` in `state.json`, `browser.reloadSession()`), which passed on CI. The step skips off Linux, as that spec does, because it reads `/proc`. The spaced Project holds `![[harbour map.png]]` and `![by path](Research/Maps/harbour%20map.png)`; both must load, with `Forms%20Spaced%20Out` and `harbour%20map.png` in the address.
9. **Waits.** Every wait is an `until` poll or `waitUntil` on page state, a file or process exit. No fixed sleep.
10. **Proving the selectors without WebKit.** A Playwright spec runs the same `formsPage.ts` helpers against the mocked UI on Chromium (shims `convertFileSrc`, serves a PNG by route, one negative test where the image 404s and the block reads as broken).

## Evidence

- `bunx tsc --noEmit`, `bunx biome check .`, `bun test scripts` (23 pass) and Playwright on Chromium (40 pass, 3 of them new) all pass.
- Selector facts were checked against `apps/desktop/src`: `.lp-wiki` and `.lp-missing` (`livePreview/decorations.ts:367`), `.lp-image` and `lp-image-broken` (`decorations.ts:75-105`), the message (`livePreview/projectLinks.ts:86`), the status text (`ProjectWindow.tsx`, `footer.status [role=status]`), the asset scope opened per Project (`src-tauri/src/host.rs:189`), and `convertFileSrc(joinPath(root, path))` (`livePreview/windowLinks.ts`).
- Not run here: the smoke spec (no WebKit, Xvfb, WebKitWebDriver or tauri-driver on this host).

## Proven where

- Proven in Chromium on the mock UI: the page helpers, the link marks, the missing-link message, image loaded and broken detection.
- Proven only on CI Linux (first run): the built app opening a Project by path, real asset-protocol loads (plain, `../` and spaced paths), the click-through, and the relaunch onto the spaced Project.

## Audit

Single-mode council (Gemini weekly quota used up, Copilot credits 18 <= 20), claude seat only.

- Round 1: DISAPPROVE, score 7, three minor problems (the spec is unrun; the embed name resolving in the real app; the relaunch pattern copied from `documents.spec.ts`). Rebutted with evidence: the helpers and `data-kind` exist (`support.ts:12-58`, `Binder.tsx:304`), `project_open` returns `opened` (`bindings.ts:204`), `resolveImage` and `decodeURIComponent` handle the names (`projectLinks.ts:45`, `decorations.ts:168`), and `documents.spec.ts:120-148` uses the same relaunch.
- Round 2: APPROVE, score 8.
- Declined minor problem: the smoke spec has not run on this host. It cannot until CI's Linux job, which is the real check.

## Surfaced

None.
