---
type: task
blocked_by: []
assets: [064-debug-build-writes-bindings-relative-to-cwd-report.md]
claimed_by: wfm-alpha-build-master-1797217461
claimed_at: 2026-12-14T03:53:58Z
---

## Question

The debug app exports `bindings.ts` to `../src/bindings.ts` relative to its working directory. Make it write to the same file from any working directory.

## What is known

- The relative path is in `apps/desktop/src-tauri/src/lib.rs` near line 116. The export test near line 251 already builds the path from `CARGO_MANIFEST_DIR`.
- Running the smoke suite from `apps/desktop` writes a stray `apps/src/bindings.ts`. Found by [New project dialog first](058-new-project-dialog-first.md).

## Done when

- [x] Running the debug app or the smoke suite from any folder writes only `apps/desktop/src/bindings.ts`, or nothing.

## Answer

The debug app now builds the `bindings.ts` path from `CARGO_MANIFEST_DIR` at compile time, so it writes `apps/desktop/src/bindings.ts` from any working directory. The app and the export test share one constant in `apps/desktop/src-tauri/src/lib.rs`. A debug binary whose `apps/desktop/src` is missing writes nothing.

**Why:** the export test already built the path this way, and launching a debug build still refreshes the bindings.

**Excluded:** removing the run-time export, and working the path out from the executable's location.

**Checked:** the debug binary, run with no display from a scratch folder, wrote a stray file before the change and none after. The smoke suite was not run locally (its tools are not installed); CI runs it on the merged batch. Details in the [decision report](../assets/064-debug-build-writes-bindings-relative-to-cwd-report.md).

Timing: wall 8m, active 8m, user 0s, wait 16s, blocked 0s | setup 7m, audit 1m (1 round) | tools 29 (1 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 105k | cost $0.89 sonnet-5-5 + $0.01 haiku-5-5
