---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T07:20:00Z
---

## Question

Check in the built app that a real Project's `.md` Documents open in the editor (the Binder row shows the title without the extension) and that the open Document is restored on relaunch.

## Decisions used

- [UI binder md documents read as other](./040-binder-md-documents-read-as-other.md): `kindOf` now reads `.md` as a Document; verified with Vitest and Playwright. A host restart cleared the seeded-reopen screenshot on the isolated KWin.

## Tests

- The tauri-driver smoke suite (ticket 028) opens a `lazuli new` Project, opens a Document, quits and relaunches.

## Done when

- [x] The smoke suite or the release checklist (ticket 030) covers the check above.

## Notes

Surfaced by ticket 040. Overlaps ticket 037 (binder walkthrough) and ticket 041 (restore); merge them into one smoke step if convenient.

## Answer

`apps/desktop/tests/smoke/documents.spec.ts` covers the check. It creates a Project, adds two Documents, and checks that each shows in the Binder by its title (no row ends in `.md`, `data-kind="document"`, the file on disk keeps `.md`), opens in the editor with its own text, and shows no extension in the path above the editor. It then sends SIGTERM (the ticket 035 quit flush), reads `state.json` for the open list and `openItem`, calls `browser.reloadSession()` to start the app again on the same data folder, and checks the Project reopens with the same Document selected and in the editor.

The selectors were proven on the mocked UI in Chromium. The spec itself runs only on CI Linux, so the SIGTERM flush, the relaunch under tauri-driver and the restore in the built app are first proven there. `reloadSession` does not run `beforeSession`, so `LAZULI_DATA_DIR` is kept. Cursor and scroll are not asserted. No change to `support.ts` or `scripts/smoke.ts`. Report: `assets/045-built-app-md-documents-open-check-report.md`.

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | setup 2m, audit 47s (1 round) | tools 36 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 116k | cost $1.10 sonnet-5-5 + $0.01 haiku-5-5
