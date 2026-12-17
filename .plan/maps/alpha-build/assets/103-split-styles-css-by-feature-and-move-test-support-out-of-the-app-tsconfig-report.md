# Ticket 103 decision report

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| How to split styles.css | one file per component owner / four coarse files (binder, menu, dialogs, status) | One file per owner (12 files incl. the base). Rules moved verbatim in original order. Shared `menu.css` (Binder and MenuBar) and `editorPane.css` (EditorPane and OutsideChangeDialog) are imported by each user. | implementer |
| Where `.dialog .btn` goes | stay in base / dialogs.css | dialogs.css. Ties `.btn.lg` at 0,2,0, but no `.btn.lg` is used in a dialog and main.tsx loads the base first. | implementer |
| App-menu variant | keep / drop lines equal to base | Dropped `border-radius` and `box-shadow` from `.menu.app` (same as `.menu`). The File menu screenshot is byte-identical. | implementer |
| Test-support home | `src/test-support/` with one tsconfig / second tsconfig | `src/test-support/{fakeBindings,livePreview,formatting,wordCount}.ts`. `tsconfig.app.json` excludes it and all `*.test.*`; `bun run tsc` and `build` check both configs, so an app file importing test support fails tsc. | implementer |
| Lint rule | biome noRestrictedImports | `**/test-support/**` restricted, off for tests, test-support and `tests/`. Checked: a temporary non-test import errored. | implementer |
| imeUndoFields.test.tsx | leave / fix | Components now load their own CSS, so a test with no base styles collapsed the layout. Added the styles import, a `documentOpen` mock and a 900x600 viewport. This is the only non-import test edit. | implementer |

Visual diff (Chromium, localhost vitest browser, 900x600): start, new-project dialog, project window, File menu, add menu, context menu and find panel PNGs are byte-identical to HEAD.
Gates run locally: fmt, scripts tests, contrast, tsc (both configs), biome ci (10 -> 8 `noDescendingSpecificity` warnings, ticket 106), Vitest on Chromium 606/606, vite build (bundle holds no vitest or fakeBindings). Not run: clippy and cargo test (no Rust change), WebKit, Playwright e2e, smoke suite (host cannot run them).

Audit: council round 1, two seats (GPT skipped, Copilot credits 18). claude 8 APPROVE, gemini 9 APPROVE.
Declined minors: `.dialog .btn` vs `.btn.lg` tie (latent, no use); lint rule not shown to fire (it was, see above); focus footer and SaveFailed not screenshotted; unanchored `**/tests/**` override; bare `./test-support` barrel import (no index exists).
