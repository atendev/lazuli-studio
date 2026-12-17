---
type: task
blocked_by: []
assets: ["087-save-failed-and-outside-change-dialogs-layout-copy-details-escape-report.md"]
claimed_by: wfm-alpha-build-master-1797489039
claimed_at: 2026-12-17T06:50:43Z
---

## Question

Can the Save failed dialog offer "Show in folder" for the path a copy was saved to?

## What is known

- [087](./087-save-failed-and-outside-change-dialogs-layout-copy-details-escape.md) fixed F52-F56 except this part of F53. The copied-to path has its own line in the dialog; "Show in folder" was skipped because it needs the Tauri opener plugin and a capability.
- Adding the plugin touches `Cargo.toml`, the Tauri builder, `capabilities/` and the CSP-free asset scope, so check what the capability may open (the copy's folder only).

## Done when

- [ ] A "Show in folder" action on the Save failed dialog's copied-to line opens the folder in the system file manager, with the capability scoped as narrowly as the plugin allows.
- [ ] A Vitest test and a mocked Playwright spec cover it; the Rust side compiles and `cargo test --workspace` is green.
