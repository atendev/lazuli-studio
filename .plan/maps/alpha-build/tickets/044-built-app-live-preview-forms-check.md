---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T08:30:00Z
---

## Question

Check the live preview forms in the built app: a link click opens the Document, a missing link shows its status message, and a Project image renders through the Tauri asset protocol (including a `../` path and a Project with spaces in its path).

## Decisions used

- [UI live preview Obsidian forms](./019-ui-live-preview-obsidian-forms.md): the built-app Done test was narrowed to Rust, Vitest and Playwright proof. The debug app rendered the Binder on an isolated KWin, but the Remote Control prompt blocks xdotool and there is no tauri-driver.

## Tests

- The tauri-driver smoke suite (ticket 028) opens a Project with a linked Document and an image, clicks the link and checks the image loaded.

## Done when

- [x] The smoke suite or the release checklist (ticket 030) covers the checks above.

## Notes

Surfaced by ticket 019. Ticket 041 already covers the 10k-word and restore checks.

## Answer

`apps/desktop/tests/smoke/forms.spec.ts` covers the check. It writes two Projects on disk (`FormsCheck` and `Forms Spaced Out`), opens the first by path, and checks that Project images load through the asset protocol by a plain path and by a `../` path (decoded, `naturalWidth > 0`, asset scheme, the Project's folder in the address). A click on a Document link opens that Document, and a click on a missing link shows `No Document named Nowhere Ever` while the open Document stays. It then sends SIGTERM, rewrites `openProjects` in `state.json`, calls `browser.reloadSession()` (the `documents.spec.ts` pattern) and checks the spaced Project's two images (`![[harbour map.png]]` and the `%20` path).

The page helpers (`smoke/formsPage.ts`) are proven on the mocked UI in Chromium by `tests/e2e/formsPage.spec.ts`. The smoke spec itself runs only on CI Linux. No app defect found. Council: single seat, round 2 APPROVE (score 8). Report: `assets/044-built-app-live-preview-forms-check-report.md`.

Timing: wall 9m, active 8m, user 0s, wait 0s, blocked 0s | implement 5m, audit 1m (1 round), gate 30s | tools 67 (4 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 157k | cost $2.69 sonnet-5-5 + $0.01 haiku-5-5
