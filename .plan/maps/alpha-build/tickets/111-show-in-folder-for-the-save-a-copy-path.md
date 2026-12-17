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

## Answer

Yes. The Save failed dialog shows a "Show in folder" button under the copied-to path. It calls a new `reveal_saved_copy` command, which takes no path and reveals only the file this window's Save a copy last wrote, using `tauri-plugin-opener` 2.7.3 as a library. The plugin is not registered, so the page gets no opener permission and `capabilities/` is unchanged. A failure shows an error with Details.

Timing: wall 6m, active 6m, user 0s, wait 0s, blocked 0s | implement 5m, audit 1m (1 round) | tools 28 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 102k | cost $0.92 sonnet-5-5 + $0.01 haiku-5-5
