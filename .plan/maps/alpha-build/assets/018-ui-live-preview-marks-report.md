# 018 ui-live-preview-marks: decision report

| # | Question | Options | Choice | Who | Audit |
|---|---|---|---|---|---|
| 1 | How to hide markers | replace decorations, or `font-size:0` marks | `.lp-hide` marks; a replace adds CodeMirror's widget buffer and moved line tops by 2px (layout test caught it) | implementer | approved |
| 2 | Screenshot comparison to the approved mock | pixel diff, or computed styles | Computed styles read from the mock loaded in an iframe, light and dark. Colours, families, radius exact; font sizes within 0.5px. A pixel diff would measure different markup. Mutation-checked. Chromium here; the same test runs on WebKit in Ubuntu CI | implementer | approved, round 2 |
| 3 | Perf proof | built app, or Vitest browser | Vitest browser (see 5). Measured on Chromium: open about 70 ms with a full-document parse, slowest scroll step under 10 ms (median 0.2 ms). CI bounds: 500 ms open, 100 ms per step (5x allowance for slow Windows and macOS runners) | implementer | minor: bound looser than 100 ms, disclosed |
| 4 | Fixture table | per-form class lists, or exact plans | `fixtures/dialect/live-preview.json`, exact plan per form, 19 rows, run by `fixtures.test.ts` | implementer | approved |
| 5 | Built-app Done test | tauri-driver or narrow | No `WebKitWebDriver`, no `tauri-driver` here; the debug hook only reaches Rust. Narrowed to Vitest and Playwright proof. Task surfaced, blocked by 028 | implementer | approved |
| 6 | Ticket 022 find and replace | n/a | A selected match inside a hidden marker reveals its source (`search.test.ts`). No `flush_request` handler added; `editorController.ts` changed by two lines | implementer | approved |
| 7 | Kept hover hint test | placeholder asserts, or a pure function | `keptHintAt(state,pos)` exported; tests for a kept span, plain text, and frontmatter | council round 1 | fixed |

Audit: single-mode, Claude seat. Round 1 DISAPPROVE 6 (blocking: image not rendered). Rebutted: image, highlight, Document link, comment and footnote forms belong to ticket 019. Round 2 APPROVE 7 (self-contradicting, retried once), retry APPROVE 8. Declined minors: `{} as never` in a test helper; the 500 ms CI bound.

Gates run locally on Chromium: tsc, Biome, contrast, Vitest browser (161 pass), Playwright mocked IPC (16 pass), cargo fmt and clippy. `cargo nextest` is not installed here; no Rust changed.

Known gaps for 019: missing-Document link style (needs the document list), `<mark>` kept as source, highlight emoji stays visible, image block.
