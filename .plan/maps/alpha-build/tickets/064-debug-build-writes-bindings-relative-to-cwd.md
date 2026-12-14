---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797217461
claimed_at: 2026-12-14T03:53:58Z
---

## Question

The debug app exports `bindings.ts` to `../src/bindings.ts` relative to its working directory. Make it write to the same file from any working directory.

## What is known

- The relative path is in `apps/desktop/src-tauri/src/lib.rs` near line 116. The export test near line 251 already builds the path from `CARGO_MANIFEST_DIR`.
- Running the smoke suite from `apps/desktop` writes a stray `apps/src/bindings.ts`. Found by [New project dialog first](058-new-project-dialog-first.md).

## Done when

- [ ] Running the debug app or the smoke suite from any folder writes only `apps/desktop/src/bindings.ts`, or nothing.
