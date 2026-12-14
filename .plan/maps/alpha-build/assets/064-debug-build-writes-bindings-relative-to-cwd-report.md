# Decision report: Debug build writes bindings.ts relative to cwd

Ticket 064, resolved in auto mode on 2026-12-13.

Council: APPROVE in round 1 of 5. Claude 8, Gemini 9. GPT was skipped because Copilot had 18 credits left (the seat needs more than 20). No subagent grilling: this is a task ticket.

## Decisions

### How the path stops depending on the working directory

- Options: build it from `CARGO_MANIFEST_DIR` at compile time; remove the run-time export and leave it to the export test; work it out at run time from the executable's location.
- Choice: compile time. Made by the main thread.
- Why: the export test already did this, so the app and the test now share one constant (`BINDINGS_PATH`). Launching a debug build still refreshes the bindings, which removing the export would have lost. The executable's location says nothing reliable about where the source is.

### What a debug binary does without its checkout

- Options: export anyway (creates folders at the build machine's path, or panics if it cannot); skip when `apps/desktop/src` is missing.
- Choice: skip. Made by the main thread.
- Why: the ticket allows "writes only that file, or nothing".

### Automated test

- Options: a test that starts the binary from another folder; no new test.
- Choice: no new test. Made by the main thread.
- Why: starting the app in a test needs either a display or a deliberate GTK failure. The shared constant is what keeps the two paths together. The behaviour was checked by hand (below).

## Checks

- Before: the debug binary started from `<scratch>/repro/a/b`, with no display, wrote `<scratch>/repro/a/src/bindings.ts`.
- After: the same run wrote nothing there, and a deleted `apps/desktop/src/bindings.ts` came back identical.
- After: a run from `apps/desktop` made no `apps/src`. A run with `apps/desktop/src` moved away recreated nothing.
- `cargo fmt --check` and `clippy -D warnings` pass, a release build has no warnings, `cargo test --workspace` passes 422 tests (cargo-nextest is not installed here), `bun test scripts` passes 28.

## Declined problems

- Claude seat, minor: the smoke suite was not run. It needs `xvfb-run`, `tauri-driver` and `WebKitWebDriver`, which are not installed here. It starts the same binary, and the run from its folder was checked. CI runs it on the merged batch.

## Gates

- Commit gate: the master's brief says to commit without asking. CI steps skipped, also by the brief. The master runs CI on the merged batch.
- Rules used: this repo has no ticket loop of its own beyond `.plan/README.md`, so the runner's rules applied, with the master's changes.
