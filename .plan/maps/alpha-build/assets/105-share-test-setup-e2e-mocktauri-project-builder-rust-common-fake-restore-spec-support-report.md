# Ticket 105 decision report

Audit: single-mode (Claude seat only; Gemini and GPT out of quota).

| Decision | Options | Choice | By |
|---|---|---|---|
| D2 Rust common | Move all of Fake/Rig/rig/shell_in; move only identical helpers | Moved `make_project` and `state_json` only. The three `Fake` structs record different calls and `Rig` differs (document.rs holds `Arc<Shell>`), so a shared Fake would need generics and hide intent. | main thread |
| D1 e2e mock | Declarative table; eval'd handler; typed helper | `mockDocuments(page, texts, project)`, `aProject()`, `calls()`, one typed `window` declaration in `mock.ts`. Handler stays data-driven, so no eval or CSP risk. Used by editor, find, formatting, links (about 240 lines saved). | main thread |
| D1 spec merges (focus+focusPage, saveFailed+savefailedPage) | Merge; keep | Declined. Each pair serves a different purpose (design shots vs smoke-helper proof), and Playwright cannot run here to verify a merge. | main thread, audit agreed |
| D1 other specs (app, binder, flows, outside, saveFailed, savefailedPage, focus*, formsPage, previewPage, imeFields) | Migrate | Declined. They use their own handler logic (events, drains, rejections); moving them blind is unsafe. Surfaced. | main thread |
| D3 restore | Extract | `restoreSupport.ts`; `restore2.spec.ts` renamed `restoreTwoWindows.spec.ts`. | main thread |
| D3 Vitest | Shared builders | `aTree`, `aProjectWith` in `fakeBindings.ts`, used by ProjectWindow and restoreState tests. Binder.test, saveFailedWindow.test and others have different shapes, so declined. | main thread |
| D3 wait_until, tauri-driver CI action | Do; decline | Declined. The wait helpers differ in timeout and poll on purpose; the CI composite action cannot be tested (CI is down). Surfaced. | main thread |

Audit round 1: DISAPPROVE 6/10, one blocker (restoreSupport.ts left untracked by `commit -a`); fixed. Minor declined: `restore as never` cast (copied from the old local helpers); links.spec now records saves (harmless).

Not run on this host: all e2e (Playwright) specs and smoke (wdio) specs. editor, find, formatting, links, restore, restoreTwoWindows were checked by tsc, biome and reading only.
